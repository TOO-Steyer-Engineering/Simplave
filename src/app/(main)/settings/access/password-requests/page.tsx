import { TreePageHeader, TreePageMain, TreePageSection } from "@/components/layout/tree-page";
import { getServerTranslator } from "@/i18n/server";
import { isSystemMailConfigured } from "@/lib/mail/system-mail.server";
import { requireManagedUserAdminContext } from "@/lib/settings/managed-user-admin.server";

import { PasswordRequestsClient, type PasswordRequestRow } from "./PasswordRequestsClient";

export const dynamic = "force-dynamic";

/** Offene „Passwort vergessen“-Anfragen der Benutzer dieser Firma (Variante ohne Mailserver). */
export default async function PasswordRequestsPage() {
  const context = await requireManagedUserAdminContext();
  const { t } = await getServerTranslator();

  const [{ data: profiles }, { data: members }] = await Promise.all([
    context.service.from("profiles").select("id, display_name, email").eq("tenant_id", context.tenantId),
    context.service.from("user_roles").select("user_id").eq("tenant_id", context.tenantId),
  ]);
  const names = new Map<string, string>();
  for (const p of (profiles ?? []) as { id: string; display_name: string | null; email: string | null }[]) {
    names.set(p.id, p.display_name?.trim() || p.email || "");
  }
  const userIds = [...new Set([...names.keys(), ...((members ?? []) as { user_id: string }[]).map((m) => m.user_id)])];

  const { data } = userIds.length
    ? await context.service
        .from("password_reset_requests")
        .select("id, user_id, email, ip, status, requested_at, handled_at")
        .in("user_id", userIds)
        .in("status", ["open", "link_created", "dismissed"])
        .order("requested_at", { ascending: false })
        .limit(50)
    : { data: [] };

  const rows: PasswordRequestRow[] = ((data ?? []) as Omit<PasswordRequestRow, "name">[]).map((r) => ({
    ...r,
    name: (r.user_id && names.get(r.user_id)) || r.email,
  }));

  return (
    <TreePageMain>
      <TreePageHeader title={t("settings.passwordRequests.title")} description={t("settings.passwordRequests.description")} />
      <TreePageSection>
        <PasswordRequestsClient rows={rows} mailConfigured={await isSystemMailConfigured()} />
      </TreePageSection>
    </TreePageMain>
  );
}
