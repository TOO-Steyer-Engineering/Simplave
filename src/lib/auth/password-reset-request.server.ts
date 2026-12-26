import "server-only";

import { findAuthUserByEmail } from "@/lib/auth/find-auth-user-by-email.server";
import { resolveRecoveryRedirectTo } from "@/lib/auth/recovery-redirect.server";
import { buildShareableRecoveryLink } from "@/lib/auth/shareable-recovery-link";
import { createServiceRoleClient } from "@/lib/database/server";
import { isSystemMailConfigured, sendSystemMail } from "@/lib/mail/system-mail.server";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { Routes } from "@/lib/routes";
import { isAdminRoleName } from "@/lib/settings/managed-user-tenants";

import { passwordResetMail, PASSWORD_RESET_LIMITS, type PasswordResetMailLang } from "./password-reset-request";

type Service = Awaited<ReturnType<typeof createServiceRoleClient>>;

export type PasswordResetRequestInput = {
  email: string;
  ip: string | null;
  userAgent: string | null;
  lang: PasswordResetMailLang;
};

/**
 * „Passwort vergessen“: Mit System-SMTP geht der Link direkt an den Benutzer (Variante A).
 * Ohne SMTP, oder wenn der Versand scheitert, geht die Anfrage an die Admins seiner Firma,
 * in Simplave und als Push aufs Handy (Variante B). Die Antwort an den Browser ist immer
 * dieselbe, damit niemand ausprobieren kann, welche Adressen ein Konto haben.
 */
export async function handlePasswordResetRequest(input: PasswordResetRequestInput): Promise<void> {
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes("@") || email.length > 320) return;

  const service = await createServiceRoleClient();
  if (await isRateLimited(service, email, input.ip)) return;

  const { user } = await findAuthUserByEmail(service, email);
  const banned = Boolean(user?.banned_until && Date.parse(user.banned_until) > Date.now());
  if (!user || banned) {
    await insertRequest(service, { email, ip: input.ip, userAgent: input.userAgent, userId: null, status: "ignored" });
    return;
  }

  if (await isSystemMailConfigured()) {
    try {
      // Anonyme Anfrage: Link-Adresse nie aus dem Host-Header (Befund B-14).
      const link = await createRecoveryLink(service, email, { trustRequestHost: false });
      const mail = passwordResetMail(input.lang, link);
      await sendSystemMail({ to: email, subject: mail.subject, text: mail.text });
      await insertRequest(service, { email, ip: input.ip, userAgent: input.userAgent, userId: user.id, status: "mailed" });
      return;
    } catch (error) {
      console.error("[PasswordReset] Mailversand fehlgeschlagen, Anfrage geht an den Admin:", error);
    }
  }

  const requestId = await insertRequest(service, { email, ip: input.ip, userAgent: input.userAgent, userId: user.id, status: "open" });
  if (requestId) await notifyAdmins(service, user.id, email, requestId);
}

async function isRateLimited(service: Service, email: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - PASSWORD_RESET_LIMITS.windowMs).toISOString();
  const byEmail = await service
    .from("password_reset_requests")
    .select("id", { count: "exact", head: true })
    .ilike("email", email)
    .gte("requested_at", since);
  if ((byEmail.count ?? 0) >= PASSWORD_RESET_LIMITS.perEmail) return true;
  if (!ip) return false;
  const byIp = await service
    .from("password_reset_requests")
    .select("id", { count: "exact", head: true })
    .eq("ip", ip)
    .gte("requested_at", since);
  return (byIp.count ?? 0) >= PASSWORD_RESET_LIMITS.perIp;
}

async function insertRequest(
  service: Service,
  row: { email: string; ip: string | null; userAgent: string | null; userId: string | null; status: string },
): Promise<string | null> {
  const { data, error } = await service
    .from("password_reset_requests")
    .insert({ email: row.email, ip: row.ip, user_agent: row.userAgent?.slice(0, 500) ?? null, user_id: row.userId, status: row.status })
    .select("id")
    .single();
  if (error) console.error("[PasswordReset] Anfrage nicht gespeichert:", error.message);
  return (data?.id as string | undefined) ?? null;
}

export async function createRecoveryLink(
  service: Service,
  email: string,
  options: { trustRequestHost?: boolean } = {},
): Promise<string> {
  const redirectTo = await resolveRecoveryRedirectTo(options);
  const { data, error } = await service.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo } });
  if (error) throw new Error("recovery_link_failed");
  const link = buildShareableRecoveryLink({
    origin: new URL(redirectTo).origin,
    hashedToken: data?.properties?.hashed_token,
    actionLink: data?.properties?.action_link,
  });
  if (!link) throw new Error("recovery_link_failed");
  return link;
}

/** Admins aller Firmen, in denen der Benutzer Mitglied ist; er selbst bekommt nichts. */
async function notifyAdmins(service: Service, userId: string, email: string, requestId: string): Promise<void> {
  try {
    const [{ data: profile }, { data: memberships }] = await Promise.all([
      service.from("profiles").select("tenant_id, display_name").eq("id", userId).maybeSingle(),
      service.from("user_roles").select("tenant_id").eq("user_id", userId),
    ]);
    const tenantIds = new Set<string>(
      [(profile as { tenant_id?: string } | null)?.tenant_id, ...(memberships ?? []).map((m) => String(m.tenant_id ?? ""))].filter(
        (id): id is string => Boolean(id),
      ),
    );
    const name = (profile as { display_name?: string } | null)?.display_name?.trim() || email;

    for (const tenantId of tenantIds) {
      const { data } = await service.from("user_roles").select("user_id, roles!inner(name)").eq("tenant_id", tenantId);
      const adminIds = (data ?? [])
        .filter((row) => {
          const roles = row.roles as { name?: string } | { name?: string }[] | null;
          const roleName = Array.isArray(roles) ? roles[0]?.name : roles?.name;
          return isAdminRoleName(String(roleName ?? ""));
        })
        .map((row) => String(row.user_id ?? ""))
        .filter((id) => id && id !== userId);
      if (adminIds.length === 0) continue;
      await createInAppNotifications(service, {
        tenantId,
        userIds: adminIds,
        category: "ACTION",
        title: `${name} bittet um ein neues Passwort`,
        body: "Über „Passwort vergessen“. Es ist kein Mailserver eingerichtet, deshalb kommt die Anfrage zu dir.",
        link: Routes.settings.accessPasswordRequests,
        sourceType: "password_reset_request",
        sourceId: requestId,
      });
    }
  } catch (error) {
    console.error("[PasswordReset] Admins nicht benachrichtigt:", error);
  }
}
