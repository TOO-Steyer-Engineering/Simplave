/**
 * PLCA1-P1: Server-side tenant check for planning_entries.cost_center_id (in addition to DB trigger).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export async function assertCostCenterBelongsToTenant(
  supabase: SupabaseClient,
  tenantId: string,
  costCenterId: string | null | undefined
): Promise<void> {
  if (costCenterId == null || String(costCenterId).trim() === "") return;
  const id = String(costCenterId).trim();
  const { data, error } = await supabase
    .from("cost_centers")
    .select("id")
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw error;
  if (!data?.id) {
    throw new Error("cost_center_id must belong to the same tenant");
  }
}
