import type { SupabaseClient } from "@supabase/supabase-js";
import type { FinanceSteeringProactiveSignal } from "./finance-steering-alert-rules";

/** A12b — cap extra finance.write recipients for critical signals (deterministic order, no tenant-wide blast). */
const CRITICAL_SECONDARY_FINANCE_WRITE_CAP = 5;

/**
 * Resolves in-app recipients for A10 delivery. Restrictive: no mass tenant-wide fan-out.
 * - critical → finance.manage holders + actor; if the actor is not finance.manage, up to five additional
 *   finance.write holders (sorted user id) for controlled routing visibility (A12b).
 * - attention / info → actor only (reminder / info channel; A9 zone remains primary surface).
 */
export async function getUserIdsWithPermission(
  supabase: SupabaseClient,
  tenantId: string,
  permissionKey: string
): Promise<string[]> {
  const { data: perm } = await supabase.from("permissions").select("id").eq("key", permissionKey).maybeSingle();
  if (!perm?.id) return [];

  const { data: rolePerms } = await supabase
    .from("role_permissions")
    .select("role_id")
    .eq("permission_id", (perm as { id: string }).id);
  const roleIds = [...new Set((rolePerms ?? []).map((r) => (r as { role_id: string }).role_id))];
  if (roleIds.length === 0) return [];

  const { data: userRoles } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .in("role_id", roleIds);
  return [...new Set((userRoles ?? []).map((u) => (u as { user_id: string }).user_id))];
}

export async function userHasPermissionInTenant(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  permissionKey: string
): Promise<boolean> {
  const { data: perm } = await supabase.from("permissions").select("id").eq("key", permissionKey).maybeSingle();
  const pid = (perm as { id: string } | null)?.id;
  if (!pid) return false;

  const { data: urs } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId);
  const roleIds = [...new Set((urs ?? []).map((r) => (r as { role_id: string }).role_id))];
  if (roleIds.length === 0) return false;

  const { count, error } = await supabase
    .from("role_permissions")
    .select("*", { count: "exact", head: true })
    .eq("permission_id", pid)
    .in("role_id", roleIds);
  if (error) return false;
  return (count ?? 0) > 0;
}

export async function resolveFinanceSteeringNotificationRecipientUserIds(
  supabase: SupabaseClient,
  tenantId: string,
  actorUserId: string,
  signal: FinanceSteeringProactiveSignal
): Promise<string[]> {
  if (signal.severity === "critical") {
    const managers = await getUserIdsWithPermission(supabase, tenantId, "finance.manage");
    const set = new Set<string>(managers);
    set.add(actorUserId);
    const actorIsManager = await userHasPermissionInTenant(supabase, tenantId, actorUserId, "finance.manage");
    if (!actorIsManager) {
      const writers = await getUserIdsWithPermission(supabase, tenantId, "finance.write");
      const sortedExtras = writers.filter((u) => !set.has(u)).sort();
      for (let i = 0; i < Math.min(CRITICAL_SECONDARY_FINANCE_WRITE_CAP, sortedExtras.length); i++) {
        set.add(sortedExtras[i]);
      }
    }
    return [...set];
  }
  return [actorUserId];
}
