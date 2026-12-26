/**
 * FBSL1 — Kanonische Plan-Szenarien/-Versionen (Header) pro Tenant.
 * @see docs/finance/FBSL1_FINANCE_BUDGET_SCENARIO_LAYER.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type PlanBudgetScenarioRow = {
  id: string;
  tenant_id: string;
  name: string;
  is_default: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export async function listPlanBudgetScenariosForTenant(
  supabase: SupabaseClient,
  tenantId: string
): Promise<PlanBudgetScenarioRow[]> {
  const { data, error } = await supabase
    .from("finance_plan_budget_scenarios")
    .select("id, tenant_id, name, is_default, sort_order, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .order("is_default", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw error;
  return (data ?? []) as PlanBudgetScenarioRow[];
}

export async function getDefaultPlanBudgetScenarioId(
  supabase: SupabaseClient,
  tenantId: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from("finance_plan_budget_scenarios")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("is_default", true)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

/** Prüft, ob die Szenario-ID zum Tenant gehört (und existiert). */
export async function assertPlanBudgetScenarioInTenant(
  supabase: SupabaseClient,
  tenantId: string,
  scenarioId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("finance_plan_budget_scenarios")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("id", scenarioId)
    .maybeSingle();
  if (error) return false;
  return data != null;
}
