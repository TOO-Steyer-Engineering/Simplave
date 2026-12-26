import type { SupabaseClient } from "@supabase/supabase-js";
import { getUserIdsWithPermission } from "./finance-steering-notification-recipients";

export type FinanceSteeringAssignableUser = {
  userId: string;
  displayName: string;
};

/**
 * A12b — Users who may receive Finance steering in-app items (finance.read/write/manage), for compact assignee pickers.
 */
export async function listFinanceSteeringAssignableUsers(
  supabase: SupabaseClient,
  tenantId: string,
  limit = 40
): Promise<FinanceSteeringAssignableUser[]> {
  const [readers, writers, managers] = await Promise.all([
    getUserIdsWithPermission(supabase, tenantId, "finance.read"),
    getUserIdsWithPermission(supabase, tenantId, "finance.write"),
    getUserIdsWithPermission(supabase, tenantId, "finance.manage"),
  ]);
  const ids = [...new Set([...readers, ...writers, ...managers])];
  if (ids.length === 0) return [];

  const { data: profs } = await supabase
    .from("profiles")
    .select("id, display_name")
    .eq("tenant_id", tenantId)
    .in("id", ids);

  const rows = (profs ?? []) as { id: string; display_name: string | null }[];
  const mapped = rows.map((r) => ({
    userId: r.id,
    displayName: r.display_name?.trim() ? r.display_name.trim() : r.id.slice(0, 8),
  }));
  mapped.sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" }));
  return mapped.slice(0, limit);
}
