import "server-only";

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/database/server";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { hasPlusAdmin } from "@/lib/plus/adminGate";

/**
 * Gemeinsamer Kontext fuer /api/mail-, /api/calendar- und /api/contacts-Routen:
 * authentifizierter tenant-scoped Client + Permission-Check.
 */

export type MailApiContext = {
  supabase: SupabaseClient;
  tenantId: string;
  userId: string;
};

type PermissionSet = "read" | "write" | "manage" | "calendar.read" | "calendar.write" | "contacts.read" | "contacts.write";

const PERMISSIONS: Record<PermissionSet, string[]> = {
  read: ["mail.read", "mail.write", "mail.manage"],
  write: ["mail.write", "mail.manage"],
  manage: ["mail.manage"],
  "calendar.read": ["calendar.read", "calendar.write", "mail.manage"],
  "calendar.write": ["calendar.write", "mail.manage"],
  "contacts.read": ["contacts.read", "contacts.write", "mail.manage"],
  "contacts.write": ["contacts.write", "mail.manage"],
};

/** Mail lesen: mail.read/write/manage oder Plus-Admin (Onboarding, Sidebar). */
export async function canReadMailAccounts(supabase: SupabaseClient): Promise<boolean> {
  if (await hasAnyPermission(supabase, PERMISSIONS.read)) return true;
  return hasPlusAdmin();
}

/** Mailkonten verbinden: mail.manage oder Plus-Admin (Onboarding/Einstellungen). */
export async function canManageMailAccounts(supabase: SupabaseClient): Promise<boolean> {
  if (await hasAnyPermission(supabase, PERMISSIONS.manage)) return true;
  return hasPlusAdmin();
}

const PLUS_ADMIN_ROLE_SLUGS = new Set(["admin", "gf", "itadmin"]);
const MAIL_CONNECT_PERMISSIONS = new Set(["mail.manage", "plus.manage"]);

function normalizeRoleSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Mandantenspezifische Berechtigung — noetig nach OAuth-Redirect, wenn
 * current_tenant_id() kurzzeitig nicht gesetzt ist.
 */
export async function canManageMailAccountsForTenant(
  supabase: SupabaseClient,
  userId: string,
  tenantId: string,
): Promise<boolean> {
  const { data: userRoles } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("user_id", userId)
    .eq("tenant_id", tenantId);

  const roleIds = (userRoles ?? []).map((row) => row.role_id).filter(Boolean) as string[];
  if (roleIds.length === 0) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", userId)
      .maybeSingle();
    return profile?.tenant_id === tenantId;
  }

  const { data: roles } = await supabase.from("roles").select("id, name").in("id", roleIds);
  for (const role of roles ?? []) {
    if (role?.name && PLUS_ADMIN_ROLE_SLUGS.has(normalizeRoleSlug(role.name))) {
      return true;
    }
  }

  const { data: rolePerms } = await supabase
    .from("role_permissions")
    .select("permission_id")
    .in("role_id", roleIds);
  const permissionIds = (rolePerms ?? []).map((row) => row.permission_id).filter(Boolean) as string[];
  if (permissionIds.length === 0) return false;

  const { data: permissions } = await supabase
    .from("permissions")
    .select("key")
    .in("id", permissionIds);
  return (permissions ?? []).some((perm) => perm?.key && MAIL_CONNECT_PERMISSIONS.has(perm.key));
}

export async function authorizeMailOAuthCallback(
  supabase: SupabaseClient,
  userId: string,
  cookieTenantId: string,
): Promise<{ ok: true; tenantId: string } | { ok: false; error: string }> {
  const sessionTenantId = await getSessionTenantId();
  if (sessionTenantId && sessionTenantId !== cookieTenantId) {
    return { ok: false, error: "forbidden" };
  }

  const tenantId = sessionTenantId ?? cookieTenantId;
  if (await canConnectMailViaOAuth(supabase, userId, tenantId)) {
    return { ok: true, tenantId };
  }
  return { ok: false, error: "forbidden" };
}

/** Mandant mit aktivem OAuth: jeder authentifizierte Mandanten-Nutzer darf sein Konto verbinden. */
export async function canConnectMailViaOAuth(
  supabase: SupabaseClient,
  userId: string,
  tenantId: string,
): Promise<boolean> {
  if (await canManageMailAccounts(supabase)) return true;
  if (await canReadMailAccounts(supabase)) return true;
  return canManageMailAccountsForTenant(supabase, userId, tenantId);
}

export async function getMailOAuthConnectContext(): Promise<MailApiContext | NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const tenantId = await getSessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: "no tenant" }, { status: 401 });
  }
  if (!(await canConnectMailViaOAuth(supabase, user.id, tenantId))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return { supabase, tenantId, userId: user.id };
}

export async function getMailOAuthContext(): Promise<MailApiContext | NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const tenantId = await getSessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: "no tenant" }, { status: 401 });
  }
  if (!(await canManageMailAccounts(supabase))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return { supabase, tenantId, userId: user.id };
}

export async function getMailApiContext(
  permission: PermissionSet,
): Promise<MailApiContext | NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const tenantId = await getSessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: "no tenant" }, { status: 401 });
  }
  const allowed =
    permission === "read"
      ? await canReadMailAccounts(supabase)
      : permission === "manage"
        ? await canManageMailAccounts(supabase)
        : await hasAnyPermission(supabase, PERMISSIONS[permission]);
  if (!allowed) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return { supabase, tenantId, userId: user.id };
}

export function isApiError(ctx: MailApiContext | NextResponse): ctx is NextResponse {
  return ctx instanceof NextResponse;
}

/** Audit-Event fuer mutierende Routen. */
export async function writeMailAuditEvent(
  supabase: SupabaseClient,
  params: {
    tenantId: string;
    userId: string;
    eventType: string;
    messageId?: string | null;
    accountId?: string | null;
    payload?: Record<string, unknown>;
  },
): Promise<void> {
  await supabase.schema("mail").from("email_events").insert({
    tenant_id: params.tenantId,
    account_id: params.accountId ?? null,
    message_id: params.messageId ?? null,
    event_type: params.eventType,
    actor_user_id: params.userId,
    payload: params.payload ?? {},
  });
}
