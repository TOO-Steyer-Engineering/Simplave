/**
 * PCMR1 — Monetäre Rate-/Kosten-Foundation für Projects Cost Forecast (Read-Model, keine Payroll-Wahrheit).
 *
 * Wahrheitsgemäß nutzbar: FPBF1-Planzeilen (`finance_plan_budget_lines`) inkl. Szenario (FBSL1) —
 * monetäre Planbasis, keine internen Stundensätze aus HR/Payroll.
 *
 * Nicht als Umrechnungsfaktoren verwendet: Kalenderzellen ohne Stunden, `system_planning_types` ohne Tarifspalten,
 * HR-Anstellungs-/Gehaltsfelder (bestehen im Schema, sind hier nicht an Projekt-Forecast angebunden).
 *
 * @see docs/projects/PCMR1_PROJECTS_COST_FORECAST_MONETARY_RATE_COST_FOUNDATION.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  listPlanBudgetLinesForTenant,
  type PlanBudgetLineWithLabels,
} from "@/lib/finance/plan-budget-lines-service";

export type PlanCostByCostCenterRow = {
  cost_center_id: string | null;
  cost_center_label: string | null;
  currency_code: string;
  sum_minor: bigint;
};

/** Klassifikation für UI/Doku — keine Laufzeit-Logik. */
export type MonetizationBasisClassification = {
  fpbf_plan_lines: "included_primary_monetary_basis";
  planning_assignment_cells: "quantity_only_without_hours_or_rates";
  planning_system_types: "no_rate_fields_in_schema";
  employee_hr_employment_rates: "not_wired_to_projects_cost_forecast";
  finance_actuals_ap_payroll: "excluded_from_this_foundation";
};

export const MONETIZATION_BASIS: MonetizationBasisClassification = {
  fpbf_plan_lines: "included_primary_monetary_basis",
  planning_assignment_cells: "quantity_only_without_hours_or_rates",
  planning_system_types: "no_rate_fields_in_schema",
  employee_hr_employment_rates: "not_wired_to_projects_cost_forecast",
  finance_actuals_ap_payroll: "excluded_from_this_foundation",
};

export type ProjectCostForecastMonetaryFoundation = {
  tenant_id: string;
  project_id: string;
  scenario_id: string | null;
  scenario_name: string | null;
  /** Anzahl geladener FPBF1-Planzeilen (Projekt + Szenario); für Readiness/PCAF1. */
  plan_budget_line_count: number;
  /** Summen je Währung aus FPBF1-Zeilen (Projekt + Szenario). */
  planned_cost_by_currency: { currency_code: string; sum_minor: bigint }[];
  /** Aggregat je Kostenstelle und Währung — Plan-Kontext, kein automatischer Stundensatz. */
  plan_cost_by_cost_center: PlanCostByCostCenterRow[];
  monetization_basis: MonetizationBasisClassification;
  load_error: string | null;
};

export function aggregatePlanCostByCurrencyFromLines(
  lines: readonly Pick<PlanBudgetLineWithLabels, "currency_code" | "plan_amount_minor">[]
): { currency_code: string; sum_minor: bigint }[] {
  const byCur = new Map<string, bigint>();
  for (const r of lines) {
    const cur = r.currency_code;
    const minor = BigInt(Math.trunc(Number(r.plan_amount_minor)));
    byCur.set(cur, (byCur.get(cur) ?? BigInt(0)) + minor);
  }
  return [...byCur.entries()]
    .map(([currency_code, sum_minor]) => ({ currency_code, sum_minor }))
    .sort((a, b) => a.currency_code.localeCompare(b.currency_code));
}

export function aggregatePlanCostByCostCenterFromLines(lines: readonly PlanBudgetLineWithLabels[]): PlanCostByCostCenterRow[] {
  const m = new Map<
    string,
    { sum_minor: bigint; cost_center_label: string | null; cost_center_id: string | null; currency_code: string }
  >();
  for (const r of lines) {
    const key = `${r.cost_center_id ?? "∅"}|${r.currency_code}`;
    const add = BigInt(Math.trunc(Number(r.plan_amount_minor)));
    const ex = m.get(key);
    if (ex) {
      ex.sum_minor += add;
    } else {
      m.set(key, {
        sum_minor: add,
        cost_center_label: r.cost_center_label,
        cost_center_id: r.cost_center_id,
        currency_code: r.currency_code,
      });
    }
  }
  return [...m.values()].sort((a, b) => {
    const la = a.cost_center_label ?? "";
    const lb = b.cost_center_label ?? "";
    if (la !== lb) return la.localeCompare(lb);
    return a.currency_code.localeCompare(b.currency_code);
  });
}

export async function loadProjectCostForecastMonetaryFoundation(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
  scenarioId: string | null,
  scenarioName: string | null
): Promise<ProjectCostForecastMonetaryFoundation> {
  const base: ProjectCostForecastMonetaryFoundation = {
    tenant_id: tenantId,
    project_id: projectId,
    scenario_id: scenarioId,
    scenario_name: scenarioName,
    plan_budget_line_count: 0,
    planned_cost_by_currency: [],
    plan_cost_by_cost_center: [],
    monetization_basis: MONETIZATION_BASIS,
    load_error: null,
  };

  if (scenarioId == null) {
    return base;
  }

  try {
    const lines = await listPlanBudgetLinesForTenant(supabase, tenantId, {
      scenarioId,
      projectId,
    });
    return {
      ...base,
      plan_budget_line_count: lines.length,
      planned_cost_by_currency: aggregatePlanCostByCurrencyFromLines(lines),
      plan_cost_by_cost_center: aggregatePlanCostByCostCenterFromLines(lines),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ...base, load_error: message };
  }
}
