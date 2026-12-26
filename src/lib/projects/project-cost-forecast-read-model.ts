/**
 * PCFF1 — Projektorientierte Kostenprognose-Foundation (Read-Model, keine zweite Finance-Wahrheit).
 * Kombiniert: FPBF1/FBSL1 Planzeilen (gewähltes Szenario) + FPTRM1 Rechnungs-/KPI-Kontext.
 * Kein Finance-Cashflow-Forecast (FFEC), kein Payroll/AP-Ist als „Forecast“.
 *
 * @see docs/projects/PCFF1_PROJECTS_COST_FORECAST_FOUNDATION.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { aggregatePlanBudgetByProject } from "@/lib/finance/plan-budget-lines-service";
import {
  getDefaultPlanBudgetScenarioId,
  listPlanBudgetScenariosForTenant,
  type PlanBudgetScenarioRow,
} from "@/lib/finance/plan-budget-scenarios-service";
import { isValidUuid } from "@/lib/finance/plan-budget-lines-validation";
import { loadProjectFinanceReadModel, type ProjectFinanceReadModel } from "@/lib/projects/project-finance-read-model";

export type PlannedCostBasisRow = {
  currency_code: string;
  sum_minor: bigint;
};

export type ProjectCostForecastFoundation = {
  tenant_id: string;
  project_id: string;
  /** Aktives FPBF1/FBSL1-Szenario für die Planbasis; null wenn keine Szenarien existieren. */
  active_scenario_id: string | null;
  active_scenario_name: string | null;
  scenarios: PlanBudgetScenarioRow[];
  planned_cost_basis: PlannedCostBasisRow[];
  finance_context: ProjectFinanceReadModel | null;
  finance_error: string | null;
};

/** @internal — für Tests: Szenario-Auswahl ohne Duplikat der FBSL1-Serverlogik. */
export function resolveActiveScenarioIdForForecast(
  requested: string | null | undefined,
  defaultId: string | null,
  scenarios: readonly { id: string }[]
): string | null {
  const valid = new Set(scenarios.map((s) => s.id));
  if (requested && isValidUuid(requested) && valid.has(requested)) {
    return requested;
  }
  return defaultId;
}

export async function loadProjectCostForecastFoundation(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
  scenarioIdFromUrl: string | null | undefined
): Promise<ProjectCostForecastFoundation> {
  const defaultScenarioId = await getDefaultPlanBudgetScenarioId(supabase, tenantId);
  const scenarios = await listPlanBudgetScenariosForTenant(supabase, tenantId);

  const activeScenarioId = resolveActiveScenarioIdForForecast(
    scenarioIdFromUrl ?? null,
    defaultScenarioId,
    scenarios
  );

  const activeScenarioName =
    activeScenarioId != null ? scenarios.find((s) => s.id === activeScenarioId)?.name ?? null : null;

  let planned_cost_basis: PlannedCostBasisRow[] = [];
  if (activeScenarioId != null) {
    const rows = await aggregatePlanBudgetByProject(supabase, tenantId, projectId, activeScenarioId);
    planned_cost_basis = rows.map((r) => ({
      currency_code: r.currency_code,
      sum_minor: r.sum_minor,
    }));
  }

  const financeResult = await loadProjectFinanceReadModel(supabase, tenantId, projectId);

  return {
    tenant_id: tenantId,
    project_id: projectId,
    active_scenario_id: activeScenarioId,
    active_scenario_name: activeScenarioName,
    scenarios,
    planned_cost_basis,
    finance_context: financeResult.ok ? financeResult.data : null,
    finance_error: financeResult.ok ? null : financeResult.error,
  };
}
