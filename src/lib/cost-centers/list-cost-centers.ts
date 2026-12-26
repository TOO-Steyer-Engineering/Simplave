import type { SupabaseClient } from "@supabase/supabase-js";
import { formatCostCenterOptionLabel, type CostCenterListRow } from "@/lib/cost-centers/types";

type CostCenterRpcRow = {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  is_system: boolean;
  is_default: boolean;
  is_active: boolean;
};

export async function listCostCenters(
  supabase: SupabaseClient,
  options?: { locale?: string; activeOnly?: boolean }
): Promise<CostCenterListRow[]> {
  const { data, error } = await supabase.rpc("cost_centers_list", {
    p_locale: options?.locale ?? null,
  });

  if (error) {
    throw error;
  }

  const rows = ((data ?? []) as CostCenterRpcRow[]).map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    is_system: Boolean(row.is_system),
    is_default: Boolean(row.is_default),
    is_active: Boolean(row.is_active),
  }));

  if (options?.activeOnly === false) {
    return rows;
  }

  return rows.filter((row) => row.is_active);
}

export async function listCostCenterOptions(
  supabase: SupabaseClient,
  options?: { locale?: string; activeOnly?: boolean }
): Promise<Array<{ id: string; label: string; is_default: boolean }>> {
  const rows = await listCostCenters(supabase, options);
  return rows.map((row) => ({
    id: row.id,
    label: formatCostCenterOptionLabel(row),
    is_default: row.is_default,
  }));
}
