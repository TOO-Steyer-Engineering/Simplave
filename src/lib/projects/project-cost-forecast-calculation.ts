/**
 * PCFC1 — Erste monetäre Forecast-Berechnung für Projects Cost Forecast (abgeleitet, keine Persistenz).
 *
 * Formel `PCFC1_FPBF_SCENARIO_SUM`: Summe der FPBF1-Planzeilen (`plan_amount_minor`) für dieses Projekt
 * und das aktive FBSL1-Szenario, aggregiert je Währung und optional je Kostenstelle + Währung.
 *
 * Nicht in der Formel: PCCI1-Kalenderzuordnungen (keine Stunden/Tarife), Payroll, Zahlungsläufe, AP-Ist, BvA, FFEC.
 *
 * @see docs/projects/PCFC1_PROJECTS_COST_FORECAST_CALCULATION_FOUNDATION.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  listPlanBudgetLinesForTenant,
  type PlanBudgetLineWithLabels,
} from "@/lib/finance/plan-budget-lines-service";
import {
  aggregatePlanCostByCostCenterFromLines,
  aggregatePlanCostByCurrencyFromLines,
  type PlanCostByCostCenterRow,
} from "@/lib/projects/project-cost-forecast-monetary-foundation-read-model";

export const PCFC1_FORMULA_ID = "PCFC1_FPBF_SCENARIO_SUM" as const;

export type ProjectCostForecastCalculationResult = {
  tenant_id: string;
  project_id: string;
  scenario_id: string | null;
  scenario_name: string | null;
  formula_id: typeof PCFC1_FORMULA_ID;
  forecast_totals_by_currency: { currency_code: string; sum_minor: bigint }[];
  forecast_breakdown_by_cost_center: PlanCostByCostCenterRow[];
  /** PCCI1-Planungseinträge fließen nicht in die monetäre Summe ein. */
  planning_assignment_entries_in_formula: false;
  load_error: string | null;
};

/** Reine Aggregation aus bereits geladenen Planzeilen — für Tests und deterministische Ableitung. */
export function buildForecastCalculationFromPlanLines(
  lines: readonly PlanBudgetLineWithLabels[]
): Pick<ProjectCostForecastCalculationResult, "forecast_totals_by_currency" | "forecast_breakdown_by_cost_center"> {
  return {
    forecast_totals_by_currency: aggregatePlanCostByCurrencyFromLines(lines),
    forecast_breakdown_by_cost_center: aggregatePlanCostByCostCenterFromLines(lines),
  };
}

export async function computeProjectCostForecastCalculation(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
  scenarioId: string | null,
  scenarioName: string | null
): Promise<ProjectCostForecastCalculationResult> {
  const empty: ProjectCostForecastCalculationResult = {
    tenant_id: tenantId,
    project_id: projectId,
    scenario_id: scenarioId,
    scenario_name: scenarioName,
    formula_id: PCFC1_FORMULA_ID,
    forecast_totals_by_currency: [],
    forecast_breakdown_by_cost_center: [],
    planning_assignment_entries_in_formula: false,
    load_error: null,
  };

  if (scenarioId == null) {
    return empty;
  }

  try {
    const lines = await listPlanBudgetLinesForTenant(supabase, tenantId, {
      scenarioId,
      projectId,
    });
    const derived = buildForecastCalculationFromPlanLines(lines);
    return {
      ...empty,
      forecast_totals_by_currency: derived.forecast_totals_by_currency,
      forecast_breakdown_by_cost_center: derived.forecast_breakdown_by_cost_center,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ...empty, load_error: message };
  }
}
