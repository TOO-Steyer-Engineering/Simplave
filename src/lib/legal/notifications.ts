/**
 * P2.2: Legal Runtime Notifications – betriebliche Hinweise für Tenant-Admins
 * Spec: p2_2_tenant_role_guarding_runtime_notifications_adoption_monitoring
 *
 * Event-Traceability: siehe docs/legal/P2_2_RUNTIME_EVENTS.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type LegalRuntimeNotificationEvent =
  | "adoption_milestone_50"
  | "adoption_milestone_90"
  | "adoption_milestone_100"
  | "low_adoption"
  | "health_warning"
  | "pending_acceptances";

/** Get user IDs with legal.admin permission for a tenant (admin, gf, it_admin roles) */
export async function getTenantLegalAdminUserIds(
  supabase: SupabaseClient,
  tenantId: string
): Promise<string[]> {
  const { data: perm } = await supabase
    .from("permissions")
    .select("id")
    .eq("key", "legal.admin")
    .maybeSingle();
  if (!perm?.id) return [];

  const { data: rolePerms } = await supabase
    .from("role_permissions")
    .select("role_id")
    .eq("permission_id", perm.id);
  const roleIds = [...new Set((rolePerms ?? []).map((r) => (r as { role_id: string }).role_id))];
  if (roleIds.length === 0) return [];

  const { data: userRoles } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .in("role_id", roleIds);
  return [...new Set((userRoles ?? []).map((u) => (u as { user_id: string }).user_id))];
}

/** Create Legal Runtime notifications for tenant admins */
export async function createLegalRuntimeNotifications(
  supabase: SupabaseClient,
  tenantId: string,
  event: LegalRuntimeNotificationEvent,
  title: string,
  body: string | null,
  link: string | null = "/settings/tenant/legal-runtime",
  sourceTypeSuffix?: string
): Promise<number> {
  const userIds = await getTenantLegalAdminUserIds(supabase, tenantId);
  if (userIds.length === 0) return 0;

  const sourceType = `LEGAL_RUNTIME_${event.toUpperCase()}${sourceTypeSuffix ? `_${sourceTypeSuffix}` : ""}`;
  const rows = userIds.map((userId) => ({
    tenant_id: tenantId,
    user_id: userId,
    category: event.includes("milestone_100") ? "INFO" : event.includes("low") || event.includes("warning") ? "WARNING" : "ACTION",
    title,
    body,
    link,
    source_type: sourceType,
    source_id: null,
  }));

  const { error } = await supabase.from("hr_core_notifications").insert(rows);
  if (error) return 0;
  return rows.length;
}

/** Check if a similar notification was created recently (deduplication) */
export async function hasRecentLegalRuntimeNotification(
  supabase: SupabaseClient,
  tenantId: string,
  sourceType: string,
  withinHours = 24
): Promise<boolean> {
  const since = new Date(Date.now() - withinHours * 60 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from("hr_core_notifications")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("source_type", sourceType)
    .gte("created_at", since)
    .limit(1);
  return (data?.length ?? 0) > 0;
}
