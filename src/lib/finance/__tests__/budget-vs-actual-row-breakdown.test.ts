import { describe, expect, it } from "vitest";
import { buildBudgetVsActualRowBreakdown } from "../budget-vs-actual-row-breakdown";
import type { BudgetVsActualDetailRow } from "../budget-vs-actual-detail-rows";

const labels = {
  sectionCompareRevenue: "Revenue comparison",
  sectionCompareExpense: "Expense comparison",
  sectionContext: "Context",
  planRevenue: "Plan revenue",
  planExpense: "Plan expense",
  planNet: "Plan net",
  actualForCompareInvoice: "Actual invoice",
  actualForCompareCash: "Actual cash",
  actualForCompareVendorAp: "Actual AP",
  actualForCompareFepr: "Actual FEPR",
  varianceInvoice: "Variance (actual − plan revenue)",
  varianceExpense: "Variance (actual − plan expense)",
  variancePct: "Variance %",
  variancePctExpense: "Variance % (of plan expense)",
  pipeline: "Pipeline",
  actualCash: "Cash",
  actualVendorAp: "Vendor AP",
  vendorLine: "Vendor",
  employeeLine: "Employee",
  planRevenueRemark: "Plan revenue remark",
  planExpenseRemark: "Plan expense remark",
};

const fmt = (minor: bigint, _currency: string) => String(minor);

function baseRow(overrides: Partial<BudgetVsActualDetailRow> = {}): BudgetVsActualDetailRow {
  return {
    row_key: "pk:EUR",
    project_id: "p1",
    project_label: "Project A",
    vendor_id: null,
    vendor_label: "—",
    employee_id: null,
    employee_label: "—",
    currency_code: "EUR",
    plan_revenue_minor: BigInt(100000),
    plan_expense_minor: BigInt(5000),
    plan_revenue_note: null,
    plan_expense_note: null,
    actual_minor: BigInt(240000),
    pipeline_minor: BigInt(1000),
    cash_payment_minor: BigInt(2000),
    vendor_ap_cost_minor: BigInt(3000),
    variance_minor: BigInt(140000),
    variance_pct: 140,
    group_row_span: 1,
    show_group_cells: true,
    ...overrides,
  };
}

describe("buildBudgetVsActualRowBreakdown", () => {
  it("invoice mode: compare block plan → actual → variance without duplicate actual lines", () => {
    const lines = buildBudgetVsActualRowBreakdown([baseRow()], "invoice", labels, fmt);
    const compareIdx = lines.findIndex((l) => l.sectionHeader && l.label === "Revenue comparison");
    const contextIdx = lines.findIndex((l) => l.sectionHeader && l.label === "Context");
    expect(compareIdx).toBeGreaterThanOrEqual(0);
    expect(contextIdx).toBeGreaterThan(compareIdx);

    const compare = lines.slice(compareIdx + 1, contextIdx);
    expect(compare.map((l) => l.label)).toEqual([
      "Plan revenue",
      "Actual invoice",
      "Variance (actual − plan revenue)",
      "Variance %",
    ]);
    expect(compare[0]?.value).toBe("100000");
    expect(compare[1]?.value).toBe("240000");
    expect(compare[2]?.value).toBe("140000");
  });

  it("cash mode: compare block uses cash actual label", () => {
    const lines = buildBudgetVsActualRowBreakdown([baseRow()], "cash", labels, fmt);
    const compareIdx = lines.findIndex((l) => l.sectionHeader && l.label === "Revenue comparison");
    const contextIdx = lines.findIndex((l) => l.sectionHeader && l.label === "Context");
    const compare = lines.slice(compareIdx + 1, contextIdx);
    expect(compare.map((l) => l.label)).toEqual([
      "Plan revenue",
      "Actual cash",
      "Variance (actual − plan revenue)",
      "Variance %",
    ]);
    expect(compare[1]?.value).toBe("240000");
  });

  it("vendor AP mode sums sub-rows under expense compare", () => {
    const group = [
      baseRow({
        group_row_span: 2,
        vendor_label: "Vendor 1",
        actual_minor: BigInt(4000),
        vendor_ap_cost_minor: BigInt(4000),
        variance_minor: BigInt(-1000),
      }),
      baseRow({
        row_key: "pk:EUR:v2",
        show_group_cells: false,
        vendor_label: "Vendor 2",
        actual_minor: BigInt(1000),
        vendor_ap_cost_minor: BigInt(1000),
      }),
    ];
    const lines = buildBudgetVsActualRowBreakdown(group, "vendor_ap", {
      ...labels,
      variancePct: labels.variancePctExpense,
    }, fmt);
    expect(lines.some((l) => l.indent && l.label.includes("Vendor 1"))).toBe(true);
    expect(lines.some((l) => l.label === "Actual AP" && l.value === "−5000")).toBe(true);
    const compareIdx = lines.findIndex((l) => l.sectionHeader && l.label === "Expense comparison");
    const contextIdx = lines.findIndex((l) => l.sectionHeader && l.label === "Context");
    const compare = lines.slice(compareIdx + 1, contextIdx);
    expect(compare.some((l) => l.label === "Variance % (of plan expense)")).toBe(true);
  });

  it("FEPR mode groups employee sub-rows under expense compare", () => {
    const group = [
      baseRow({
        group_row_span: 2,
        employee_label: "Alice",
        actual_minor: BigInt(6000),
        variance_minor: BigInt(1000),
      }),
      baseRow({
        row_key: "pk:EUR:e2",
        show_group_cells: false,
        employee_label: "Bob",
        actual_minor: BigInt(4000),
      }),
    ];
    const lines = buildBudgetVsActualRowBreakdown(group, "fepr", {
      ...labels,
      variancePct: labels.variancePctExpense,
    }, fmt);
    expect(lines.some((l) => l.indent && l.label.includes("Alice"))).toBe(true);
    expect(lines.some((l) => l.label === "Actual FEPR" && l.value === "−10000")).toBe(true);
    expect(lines[0]?.label).toBe("Expense comparison");
  });
});
