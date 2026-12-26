import { describe, expect, it } from "vitest";
import { buildForecastCalculationFromPlanLines, PCFC1_FORMULA_ID } from "../project-cost-forecast-calculation";
import type { PlanBudgetLineWithLabels } from "@/lib/finance/plan-budget-lines-service";

function line(
  overrides: Partial<PlanBudgetLineWithLabels> & Pick<PlanBudgetLineWithLabels, "currency_code" | "plan_amount_minor">
): PlanBudgetLineWithLabels {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    tenant_id: "00000000-0000-4000-8000-000000000002",
    scenario_id: "00000000-0000-4000-8000-000000000003",
    period_start: "2026-01-01",
    legal_entity_id: "00000000-0000-4000-8000-000000000004",
    project_id: "00000000-0000-4000-8000-000000000005",
    cost_center_id: null,
    notes: null,
    created_at: "",
    updated_at: "",
    legal_entity_name: null,
    project_label: null,
    scenario_name: null,
    cost_center_label: null,
    ...overrides,
  };
}

describe("PCFC1 buildForecastCalculationFromPlanLines", () => {
  it("liefert dieselbe Summenlogik wie FPBF-Aggregation (Währung)", () => {
    const r = buildForecastCalculationFromPlanLines([
      line({ currency_code: "EUR", plan_amount_minor: 100 }),
      line({ currency_code: "EUR", plan_amount_minor: 50 }),
    ]);
    expect(r.forecast_totals_by_currency.find((x) => x.currency_code === "EUR")?.sum_minor).toBe(BigInt(150));
  });

  it("exportiert stabile Formel-Kennung", () => {
    expect(PCFC1_FORMULA_ID).toBe("PCFC1_FPBF_SCENARIO_SUM");
  });
});
