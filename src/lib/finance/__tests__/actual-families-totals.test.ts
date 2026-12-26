import { describe, expect, it } from "vitest";
import type { ActualFamiliesDetailRow } from "@/lib/finance/actual-families-detail-rows";
import {
  computeActualFamiliesCurrencyTotals,
  computeActualFamiliesGroupNetMinor,
} from "@/lib/finance/actual-families-totals";

function row(
  partial: Partial<ActualFamiliesDetailRow> & Pick<ActualFamiliesDetailRow, "row_key">,
): ActualFamiliesDetailRow {
  return {
    row_key: partial.row_key,
    project_id: partial.project_id ?? "p1",
    project_label: partial.project_label ?? "Proj A",
    vendor_id: partial.vendor_id ?? null,
    vendor_label: partial.vendor_label ?? "—",
    employee_id: partial.employee_id ?? null,
    employee_label: partial.employee_label ?? "—",
    currency_code: partial.currency_code ?? "EUR",
    plan_revenue_note: partial.plan_revenue_note ?? null,
    plan_expense_note: partial.plan_expense_note ?? null,
    plan_minor: partial.plan_minor ?? BigInt(0),
    invoice_issued_actual_minor: partial.invoice_issued_actual_minor ?? BigInt(0),
    invoice_pipeline_minor: partial.invoice_pipeline_minor ?? BigInt(0),
    cash_payment_actual_minor: partial.cash_payment_actual_minor ?? BigInt(0),
    vendor_ap_cost_actual_minor: partial.vendor_ap_cost_actual_minor ?? BigInt(0),
    employee_payment_run_actual_minor: partial.employee_payment_run_actual_minor ?? BigInt(0),
    group_row_span: partial.group_row_span ?? 1,
    show_group_cells: partial.show_group_cells ?? true,
  };
}

describe("actual-families-totals", () => {
  it("computes group net as revenue minus expenses", () => {
    const rows = [
      row({
        row_key: "pk1:EUR:v:v1",
        show_group_cells: true,
        group_row_span: 2,
        invoice_issued_actual_minor: BigInt(10000),
        cash_payment_actual_minor: BigInt(5000),
        employee_payment_run_actual_minor: BigInt(2000),
        vendor_label: "Vendor A",
        vendor_ap_cost_actual_minor: BigInt(3000),
      }),
      row({
        row_key: "pk1:EUR:v:v2",
        show_group_cells: false,
        vendor_label: "Vendor B",
        vendor_ap_cost_actual_minor: BigInt(1000),
        employee_payment_run_actual_minor: BigInt(2000),
      }),
    ];

    expect(computeActualFamiliesGroupNetMinor(rows)).toBe(BigInt(9000));
  });

  it("aggregates currency totals with net per currency", () => {
    const rows = [
      row({
        row_key: "pk1:EUR:__single__",
        plan_minor: BigInt(50000),
        invoice_issued_actual_minor: BigInt(10000),
        cash_payment_actual_minor: BigInt(0),
        vendor_ap_cost_actual_minor: BigInt(4000),
        employee_payment_run_actual_minor: BigInt(1000),
      }),
    ];

    const totals = computeActualFamiliesCurrencyTotals(rows);
    expect(totals).toHaveLength(1);
    expect(totals[0].plan_minor).toBe(BigInt(50000));
    expect(totals[0].vendor_ap_cost_actual_minor).toBe(BigInt(4000));
    expect(totals[0].net_total_minor).toBe(BigInt(5000));
  });
});
