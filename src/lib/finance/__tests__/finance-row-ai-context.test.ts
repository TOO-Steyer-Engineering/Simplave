import { describe, expect, it } from "vitest";
import {
  breakdownLinesFromBvaOrAfc,
  buildPlanBudgetRowAiContext,
  formatFinanceRowContextBlock,
  parseFinanceRowAiContext,
  type FinanceRowAiContext,
} from "@/lib/finance/finance-row-ai-context";

describe("formatFinanceRowContextBlock", () => {
  it("formats view, row label, period and breakdown lines", () => {
    const ctx: FinanceRowAiContext = {
      view: "budget_vs_actual",
      rowLabel: "PRJ-1 · EUR",
      periodHint: "2026-03",
      mode: "Rechnungsumsatz",
      scenarioName: "Basisplan",
      breakdownLines: [
        { label: "Planumsatz", value: "10.000,00 EUR" },
        { label: "Ist", value: "8.500,00 EUR" },
      ],
    };

    const block = formatFinanceRowContextBlock(ctx);
    expect(block).toContain("Budget vs. Ist");
    expect(block).toContain("PRJ-1 · EUR");
    expect(block).toContain("2026-03");
    expect(block).toContain("Basisplan");
    expect(block).toContain("Planumsatz: 10.000,00 EUR");
  });
});

describe("breakdownLinesFromBvaOrAfc", () => {
  it("skips section headers and note blocks keep values", () => {
    const lines = breakdownLinesFromBvaOrAfc([
      { label: "Vergleich", value: "", sectionHeader: true },
      { label: "Plan", value: "100 EUR" },
      { label: "Bemerkung", value: "Test", noteBlock: true },
    ]);
    expect(lines).toEqual([
      { label: "Plan", value: "100 EUR" },
      { label: "Bemerkung", value: "Test" },
    ]);
  });
});

describe("buildPlanBudgetRowAiContext", () => {
  it("maps plan line fields without ids", () => {
    const ctx = buildPlanBudgetRowAiContext({
      row: {
        id: "uuid-should-not-appear",
        tenant_id: "t1",
        scenario_id: "s1",
        period_start: "2026-03-01",
        legal_entity_id: "le1",
        project_id: "p1",
        cost_center_id: null,
        plan_amount_minor: 100_000,
        currency_code: "EUR",
        notes: "Projektstart",
        created_at: "",
        updated_at: "",
        legal_entity_name: "GmbH",
        project_label: "PRJ · Demo",
        cost_center_label: null,
        scenario_name: "Basis",
      },
      formattedAmount: "1.000,00",
      periodLabel: "2026-03",
      bvaModeLabel: "Rechnungsumsatz",
    });

    expect(ctx.view).toBe("plan_budget");
    expect(JSON.stringify(ctx)).not.toContain("uuid-should-not-appear");
    expect(ctx.breakdownLines.some((l) => l.label === "Planbetrag" && l.value.includes("EUR"))).toBe(
      true,
    );
  });
});

describe("parseFinanceRowAiContext", () => {
  it("accepts valid pageContext payloads", () => {
    const parsed = parseFinanceRowAiContext({
      view: "actual_families",
      rowLabel: "Demo",
      breakdownLines: [{ label: "Netto", value: "0" }],
    });
    expect(parsed?.view).toBe("actual_families");
  });

  it("rejects invalid view or empty breakdown", () => {
    expect(parseFinanceRowAiContext(null)).toBeNull();
    expect(
      parseFinanceRowAiContext({
        view: "unknown",
        rowLabel: "x",
        breakdownLines: [{ label: "a", value: "b" }],
      }),
    ).toBeNull();
    expect(
      parseFinanceRowAiContext({
        view: "plan_budget",
        rowLabel: "",
        breakdownLines: [{ label: "a", value: "b" }],
      }),
    ).toBeNull();
  });
});
