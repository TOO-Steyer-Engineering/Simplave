import { describe, expect, it } from "vitest";
import { buildActualFamiliesRowBreakdown } from "../actual-families-row-breakdown";
import type { ActualFamiliesDetailRow } from "../actual-families-detail-rows";

const labels = {
  sectionColumns: "Columns",
  sectionNetTotal: "Net total",
  sectionContext: "Context",
  planNet: "Plan net",
  pipeline: "Pipeline",
  invoiceIssued: "Invoice",
  cashPayment: "Cash",
  vendorAp: "Vendor AP",
  vendorLine: "Vendor",
  fepr: "FEPR",
  employeeLine: "Employee",
  netTotal: "Grand total",
  nonAdditiveNote: "Do not add columns",
  planRevenueRemark: "Plan revenue remark",
  planExpenseRemark: "Plan expense remark",
};

const fmt = (minor: bigint, _currency: string) => String(minor);

function baseRow(overrides: Partial<ActualFamiliesDetailRow> = {}): ActualFamiliesDetailRow {
  return {
    row_key: "pk:EUR",
    project_id: "p1",
    project_label: "Project A",
    vendor_id: null,
    vendor_label: "—",
    employee_id: null,
    employee_label: "—",
    currency_code: "EUR",
    plan_minor: BigInt(100000),
    plan_revenue_note: null,
    plan_expense_note: null,
    invoice_pipeline_minor: BigInt(1000),
    invoice_issued_actual_minor: BigInt(200000),
    cash_payment_actual_minor: BigInt(50000),
    vendor_ap_cost_actual_minor: BigInt(0),
    employee_payment_run_actual_minor: BigInt(30000),
    group_row_span: 1,
    show_group_cells: true,
    ...overrides,
  };
}

describe("buildActualFamiliesRowBreakdown", () => {
  it("includes column values and net total for a simple group", () => {
    const lines = buildActualFamiliesRowBreakdown([baseRow()], labels, fmt);
    expect(lines.some((l) => l.label === "Plan net" && l.value === "100000")).toBe(true);
    expect(lines.some((l) => l.label === "Invoice" && l.value === "200000")).toBe(true);
    expect(lines.some((l) => l.label === "FEPR" && l.value === "−30000")).toBe(true);
    expect(lines.some((l) => l.label === "Grand total" && l.value === "220000")).toBe(true);
    expect(lines.some((l) => l.label === "Do not add columns")).toBe(true);
  });

  it("lists vendor sub-rows when fan-out", () => {
    const group = [
      baseRow({
        group_row_span: 2,
        vendor_label: "Vendor 1",
        vendor_ap_cost_actual_minor: BigInt(4000),
        employee_payment_run_actual_minor: BigInt(0),
      }),
      baseRow({
        row_key: "pk:EUR:v2",
        show_group_cells: false,
        vendor_label: "Vendor 2",
        vendor_ap_cost_actual_minor: BigInt(1000),
        employee_payment_run_actual_minor: BigInt(0),
      }),
    ];
    const lines = buildActualFamiliesRowBreakdown(group, labels, fmt);
    expect(lines.some((l) => l.indent && l.label.includes("Vendor 1"))).toBe(true);
    expect(lines.some((l) => l.label === "Vendor AP" && l.value === "−5000")).toBe(true);
  });
});
