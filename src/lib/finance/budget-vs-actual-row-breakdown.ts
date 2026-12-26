import type { BudgetVsActualDetailRow } from "@/lib/finance/budget-vs-actual-detail-rows";

export type BvaBreakdownMode = "invoice" | "cash" | "vendor_ap" | "fepr";

export type BvaBreakdownLine = {
  label: string;
  value: string;
  indent?: boolean;
  emphasis?: boolean;
  expense?: boolean;
  sectionHeader?: boolean;
  /** Plan-Bemerkung: Label oben, Fließtext darunter (kein Betrag rechts). */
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

function sumActualMinor(rows: BudgetVsActualDetailRow[]): bigint {
  return rows.reduce((sum, r) => sum + r.actual_minor, BigInt(0));
}

function sectionHeader(label: string): BvaBreakdownLine {
  return { label, value: "", sectionHeader: true };
}

function appendContextPlanNotes(
  lines: BvaBreakdownLine[],
  head: BudgetVsActualDetailRow,
  labels: { planRevenueRemark: string; planExpenseRemark: string },
) {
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
}

export function buildBudgetVsActualRowBreakdown(
  groupRows: BudgetVsActualDetailRow[],
  mode: BvaBreakdownMode,
  labels: {
    sectionCompareRevenue: string;
    sectionCompareExpense: string;
    sectionContext: string;
    planRevenue: string;
    planExpense: string;
    planNet: string;
    actualForCompareInvoice: string;
    actualForCompareCash: string;
    actualForCompareVendorAp: string;
    actualForCompareFepr: string;
    varianceInvoice: string;
    varianceExpense: string;
    variancePct: string;
    pipeline: string;
    actualCash: string;
    actualVendorAp: string;
    vendorLine: string;
    employeeLine: string;
    planRevenueRemark: string;
    planExpenseRemark: string;
  },
  formatCurrency: (minor: bigint, currency: string) => string,
): BvaBreakdownLine[] {
  if (groupRows.length === 0) return [];

  const head = groupRows[0];
  const currency = head.currency_code;
  const planNetMinor = head.plan_revenue_minor - head.plan_expense_minor;

  if (mode === "invoice") {
    const lines: BvaBreakdownLine[] = [
      sectionHeader(labels.sectionCompareRevenue),
      {
        label: labels.planRevenue,
        value: formatRevenueMinor(head.plan_revenue_minor, currency, formatCurrency),
      },
      {
        label: labels.actualForCompareInvoice,
        value: formatRevenueMinor(head.actual_minor, currency, formatCurrency),
      },
      {
        label: labels.varianceInvoice,
        value: formatSignedMinor(head.variance_minor, currency, formatCurrency),
        emphasis: true,
      },
    ];
    if (head.variance_pct != null) {
      lines.push({
        label: labels.variancePct,
        value: `${head.variance_pct.toFixed(1)} %`,
        emphasis: true,
      });
    }
    lines.push(sectionHeader(labels.sectionContext));
    appendContextPlanNotes(lines, head, labels);
    lines.push({
      label: labels.planExpense,
      value: formatExpenseMinor(head.plan_expense_minor, currency, formatCurrency),
      expense: true,
    });
    lines.push({
      label: labels.planNet,
      value: formatSignedMinor(planNetMinor, currency, formatCurrency),
    });
    lines.push({
      label: labels.pipeline,
      value: formatRevenueMinor(head.pipeline_minor, currency, formatCurrency),
    });
    lines.push({
      label: labels.actualCash,
      value: formatRevenueMinor(head.cash_payment_minor, currency, formatCurrency),
    });
    lines.push({
      label: labels.actualVendorAp,
      value: formatExpenseMinor(head.vendor_ap_cost_minor, currency, formatCurrency),
      expense: true,
    });
    return lines;
  }

  if (mode === "cash") {
    const lines: BvaBreakdownLine[] = [
      sectionHeader(labels.sectionCompareRevenue),
      {
        label: labels.planRevenue,
        value: formatRevenueMinor(head.plan_revenue_minor, currency, formatCurrency),
      },
      {
        label: labels.actualForCompareCash,
        value: formatRevenueMinor(head.actual_minor, currency, formatCurrency),
      },
      {
        label: labels.varianceInvoice,
        value: formatSignedMinor(head.variance_minor, currency, formatCurrency),
        emphasis: true,
      },
    ];
    if (head.variance_pct != null) {
      lines.push({
        label: labels.variancePct,
        value: `${head.variance_pct.toFixed(1)} %`,
        emphasis: true,
      });
    }
    lines.push(sectionHeader(labels.sectionContext));
    appendContextPlanNotes(lines, head, labels);
    lines.push({
      label: labels.planExpense,
      value: formatExpenseMinor(head.plan_expense_minor, currency, formatCurrency),
      expense: true,
    });
    lines.push({
      label: labels.planNet,
      value: formatSignedMinor(planNetMinor, currency, formatCurrency),
    });
    return lines;
  }

  const totalActual = sumActualMinor(groupRows);
  const actualCompareLabel =
    mode === "vendor_ap" ? labels.actualForCompareVendorAp : labels.actualForCompareFepr;
  const subLabel = mode === "vendor_ap" ? labels.vendorLine : labels.employeeLine;

  const lines: BvaBreakdownLine[] = [
    sectionHeader(labels.sectionCompareExpense),
    {
      label: labels.planExpense,
      value: formatExpenseMinor(head.plan_expense_minor, currency, formatCurrency),
      expense: true,
    },
  ];

  for (const sub of groupRows) {
    const name = mode === "vendor_ap" ? sub.vendor_label : sub.employee_label;
    if (name === "—" && sub.actual_minor === BigInt(0)) continue;
    lines.push({
      label: `${subLabel}: ${name}`,
      value: formatExpenseMinor(sub.actual_minor, currency, formatCurrency),
      indent: true,
      expense: true,
    });
  }

  lines.push({
    label: actualCompareLabel,
    value: formatExpenseMinor(totalActual, currency, formatCurrency),
    expense: true,
  });
  lines.push({
    label: labels.varianceExpense,
    value: formatSignedMinor(head.variance_minor, currency, formatCurrency),
    emphasis: true,
  });
  if (head.variance_pct != null) {
    lines.push({
      label: labels.variancePct,
      value: `${head.variance_pct.toFixed(1)} %`,
      emphasis: true,
    });
  }

  lines.push(sectionHeader(labels.sectionContext));
  appendContextPlanNotes(lines, head, labels);
  lines.push({
    label: labels.planRevenue,
    value: formatRevenueMinor(head.plan_revenue_minor, currency, formatCurrency),
  });
  lines.push({
    label: labels.planNet,
    value: formatSignedMinor(planNetMinor, currency, formatCurrency),
  });

  return lines;
}
