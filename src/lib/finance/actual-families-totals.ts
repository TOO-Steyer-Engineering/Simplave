import type { ActualFamiliesDetailRow } from "@/lib/finance/actual-families-detail-rows";

export type ActualFamiliesCurrencyTotals = {
  currency_code: string;
  plan_minor: bigint;
  invoice_pipeline_minor: bigint;
  invoice_issued_actual_minor: bigint;
  cash_payment_actual_minor: bigint;
  vendor_ap_cost_actual_minor: bigint;
  employee_payment_run_actual_minor: bigint;
  net_total_minor: bigint;
};

export function actualFamiliesGroupKey(row: ActualFamiliesDetailRow): string {
  const parts = row.row_key.split(":");
  return `${parts[0]}:${parts[1]}`;
}

/** Netto je Projekt×Währung: Einnahmen (Rechnung + Cash) minus Ausgaben (AP + FEPR). */
export function computeActualFamiliesGroupNetMinor(
  rows: ActualFamiliesDetailRow[],
): bigint {
  const head = rows.find((r) => r.show_group_cells);
  if (!head) return BigInt(0);

  const vendorSum = rows.reduce(
    (sum, r) => sum + r.vendor_ap_cost_actual_minor,
    BigInt(0),
  );
  const hasVendorRows = rows.some((r) => r.vendor_label !== "—");
  const feprSum = hasVendorRows
    ? head.employee_payment_run_actual_minor
    : rows.reduce((sum, r) => sum + r.employee_payment_run_actual_minor, BigInt(0));

  return (
    head.invoice_issued_actual_minor +
    head.cash_payment_actual_minor -
    vendorSum -
    feprSum
  );
}

export function computeActualFamiliesCurrencyTotals(
  rows: ActualFamiliesDetailRow[],
): ActualFamiliesCurrencyTotals[] {
  const byCurrency = new Map<string, Omit<ActualFamiliesCurrencyTotals, "net_total_minor">>();
  const groups = new Map<string, ActualFamiliesDetailRow[]>();

  for (const r of rows) {
    let bucket = byCurrency.get(r.currency_code);
    if (!bucket) {
      bucket = {
        currency_code: r.currency_code,
        plan_minor: BigInt(0),
        invoice_pipeline_minor: BigInt(0),
        invoice_issued_actual_minor: BigInt(0),
        cash_payment_actual_minor: BigInt(0),
        vendor_ap_cost_actual_minor: BigInt(0),
        employee_payment_run_actual_minor: BigInt(0),
      };
      byCurrency.set(r.currency_code, bucket);
    }

    if (r.show_group_cells) {
      bucket.plan_minor += r.plan_minor;
      bucket.invoice_pipeline_minor += r.invoice_pipeline_minor;
      bucket.invoice_issued_actual_minor += r.invoice_issued_actual_minor;
      bucket.cash_payment_actual_minor += r.cash_payment_actual_minor;
      bucket.employee_payment_run_actual_minor += r.employee_payment_run_actual_minor;
    } else if (r.vendor_label === "—" && r.employee_label !== "—") {
      bucket.employee_payment_run_actual_minor += r.employee_payment_run_actual_minor;
    }

    bucket.vendor_ap_cost_actual_minor += r.vendor_ap_cost_actual_minor;

    const gk = actualFamiliesGroupKey(r);
    const groupRows = groups.get(gk) ?? [];
    groupRows.push(r);
    groups.set(gk, groupRows);
  }

  const netByCurrency = new Map<string, bigint>();
  for (const groupRows of groups.values()) {
    const head = groupRows.find((r) => r.show_group_cells);
    if (!head) continue;
    const net = computeActualFamiliesGroupNetMinor(groupRows);
    netByCurrency.set(
      head.currency_code,
      (netByCurrency.get(head.currency_code) ?? BigInt(0)) + net,
    );
  }

  return [...byCurrency.values()]
    .map((bucket) => ({
      ...bucket,
      net_total_minor: netByCurrency.get(bucket.currency_code) ?? BigInt(0),
    }))
    .sort((a, b) => a.currency_code.localeCompare(b.currency_code));
}
