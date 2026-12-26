import { describe, expect, it } from "vitest";
import {
  aggregatePlanCostByCostCenterFromLines,
  aggregatePlanCostByCurrencyFromLines,
} from "../project-cost-forecast-monetary-foundation-read-model";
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

describe("aggregatePlanCostByCurrencyFromLines", () => {
  it("summiert je Währung", () => {
    const rows = aggregatePlanCostByCurrencyFromLines([
      line({ currency_code: "EUR", plan_amount_minor: 100 }),
      line({ currency_code: "EUR", plan_amount_minor: 50 }),
      line({ currency_code: "USD", plan_amount_minor: 10 }),
    ]);
    expect(rows.find((r) => r.currency_code === "EUR")?.sum_minor).toBe(BigInt(150));
    expect(rows.find((r) => r.currency_code === "USD")?.sum_minor).toBe(BigInt(10));
  });
});

describe("aggregatePlanCostByCostCenterFromLines", () => {
  it("gruppiert nach Kostenstelle und Währung", () => {
    const cc = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const rows = aggregatePlanCostByCostCenterFromLines([
      line({
        cost_center_id: cc,
        cost_center_label: "CC · A",
        currency_code: "EUR",
        plan_amount_minor: 200,
      }),
      line({
        cost_center_id: cc,
        cost_center_label: "CC · A",
        currency_code: "EUR",
        plan_amount_minor: 100,
      }),
      line({
        cost_center_id: null,
        cost_center_label: null,
        currency_code: "EUR",
        plan_amount_minor: 50,
      }),
    ]);
    expect(rows).toHaveLength(2);
    const withCc = rows.find((r) => r.cost_center_id === cc);
    expect(withCc?.sum_minor).toBe(BigInt(300));
    const noCc = rows.find((r) => r.cost_center_id == null);
    expect(noCc?.sum_minor).toBe(BigInt(50));
  });
});
