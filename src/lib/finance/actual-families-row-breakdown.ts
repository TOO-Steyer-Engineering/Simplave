import type { ActualFamiliesDetailRow } from "@/lib/finance/actual-families-detail-rows";
import { computeActualFamiliesGroupNetMinor } from "@/lib/finance/actual-families-totals";

export type AfcBreakdownLine = {
  label: string;
  value: string;
  indent?: boolean;
  emphasis?: boolean;
  expense?: boolean;
  sectionHeader?: boolean;
  noteBlock?: boolean;
};

function formatRevenueMinor(
  minor: bigint,
  currency: string,
  formatCurrency: (minor: bigint, currency: string) => string,
): string {
  if (minor === BigInt(0)) return "—";
  return formatCurrency(minor, currency);
}

function formatExpenseMinor(
  minor: bigint,
  currency: string,
  formatCurrency: (minor: bigint, currency: string) => string,
): string {
  if (minor === BigInt(0)) return "—";
  return `−${formatCurrency(minor, currency)}`;
}

function formatSignedMinor(
  minor: bigint,
  currency: string,
  formatCurrency: (minor: bigint, currency: string) => string,
): string {
  if (minor === BigInt(0)) return "—";
  if (minor < BigInt(0)) {
    return `−${formatCurrency(-minor, currency)}`;
  }
  return formatCurrency(minor, currency);
}

function sectionHeader(label: string): AfcBreakdownLine {
  return { label, value: "", sectionHeader: true };
}

export function buildActualFamiliesRowBreakdown(
  groupRows: ActualFamiliesDetailRow[],
  labels: {
    sectionColumns: string;
    sectionNetTotal: string;
    sectionContext: string;
    planNet: string;
    pipeline: string;
    invoiceIssued: string;
    cashPayment: string;
    vendorAp: string;
    vendorLine: string;
    fepr: string;
    employeeLine: string;
    netTotal: string;
    nonAdditiveNote: string;
    planRevenueRemark: string;
    planExpenseRemark: string;
  },
  formatCurrency: (minor: bigint, currency: string) => string,
): AfcBreakdownLine[] {
  if (groupRows.length === 0) return [];

  const head = groupRows[0];
  const currency = head.currency_code;
  const netMinor = computeActualFamiliesGroupNetMinor(groupRows);

  const vendorSum = groupRows.reduce(
    (sum, r) => sum + r.vendor_ap_cost_actual_minor,
    BigInt(0),
  );
  const hasVendorRows = groupRows.some((r) => r.vendor_label !== "—");
  const feprSum = hasVendorRows
    ? head.employee_payment_run_actual_minor
    : groupRows.reduce((sum, r) => sum + r.employee_payment_run_actual_minor, BigInt(0));

  const lines: AfcBreakdownLine[] = [sectionHeader(labels.sectionColumns)];

  lines.push({
    label: labels.planNet,
    value: formatSignedMinor(head.plan_minor, currency, formatCurrency),
  });
  lines.push({
    label: labels.pipeline,
    value: formatRevenueMinor(head.invoice_pipeline_minor, currency, formatCurrency),
  });
  lines.push({
    label: labels.invoiceIssued,
    value: formatRevenueMinor(head.invoice_issued_actual_minor, currency, formatCurrency),
  });
  lines.push({
    label: labels.cashPayment,
    value: formatRevenueMinor(head.cash_payment_actual_minor, currency, formatCurrency),
  });

  for (const sub of groupRows) {
    if (sub.vendor_label === "—" && sub.vendor_ap_cost_actual_minor === BigInt(0)) continue;
    if (sub.vendor_ap_cost_actual_minor === BigInt(0) && sub.vendor_label === "—") continue;
    lines.push({
      label: `${labels.vendorLine}: ${sub.vendor_label}`,
      value: formatExpenseMinor(sub.vendor_ap_cost_actual_minor, currency, formatCurrency),
      indent: groupRows.length > 1,
      expense: true,
    });
  }
  if (vendorSum !== BigInt(0) && groupRows.length > 1) {
    lines.push({
      label: labels.vendorAp,
      value: formatExpenseMinor(vendorSum, currency, formatCurrency),
      expense: true,
    });
  } else if (vendorSum !== BigInt(0)) {
    lines.push({
      label: labels.vendorAp,
      value: formatExpenseMinor(vendorSum, currency, formatCurrency),
      expense: true,
    });
  }

  const feprSubs = groupRows.filter(
    (r) => r.employee_label !== "—" && r.employee_payment_run_actual_minor !== BigInt(0),
  );
  if (feprSubs.length > 0 && !hasVendorRows) {
    for (const sub of feprSubs) {
      lines.push({
        label: `${labels.employeeLine}: ${sub.employee_label}`,
        value: formatExpenseMinor(sub.employee_payment_run_actual_minor, currency, formatCurrency),
        indent: feprSubs.length > 1,
        expense: true,
      });
    }
  }
  if (feprSum !== BigInt(0)) {
    lines.push({
      label: labels.fepr,
      value: formatExpenseMinor(feprSum, currency, formatCurrency),
      expense: true,
    });
  }

  lines.push(sectionHeader(labels.sectionNetTotal));
  lines.push({
    label: labels.netTotal,
    value: formatSignedMinor(netMinor, currency, formatCurrency),
    emphasis: true,
  });

  lines.push(sectionHeader(labels.sectionContext));
  if (head.plan_revenue_note?.trim()) {
    lines.push({
      label: labels.planRevenueRemark,
      value: head.plan_revenue_note.trim(),
      indent: true,
      noteBlock: true,
    });
  }
  if (head.plan_expense_note?.trim()) {
    lines.push({
      label: labels.planExpenseRemark,
      value: head.plan_expense_note.trim(),
      indent: true,
      noteBlock: true,
    });
  }
  lines.push({
    label: labels.nonAdditiveNote,
    value: "",
  });

  return lines;
}
