import type { OpenAmountMinorByCurrencyAggregate } from "@/lib/finance/finance-currency-aggregation";
import type { AgingBucket, OpenItemRow } from "@/lib/finance/open-items-service";
import type { ReceivablesReportingPageData } from "@/lib/finance/receivables-reporting-types";
import { Routes, financeDunningNewHandover } from "@/lib/routes";

export type ReceivablesReportingSectionKey =
  | "summary"
  | "triage"
  | "dunning"
  | "aging"
  | "status"
  | "drilldown";

export type ReceivablesReportingAmount =
  | { kind: "openAggregate"; aggregate: OpenAmountMinorByCurrencyAggregate }
  | { kind: "minor"; minor: number; currencyCode: string }
  | { kind: "empty" };

export type ReceivablesReportingTableRow = {
  id: string;
  sectionKey: ReceivablesReportingSectionKey;
  sectionLabel: string;
  metricLabel: string;
  count: number | null;
  amount: ReceivablesReportingAmount;
  href: string | null;
  drillLabel: string | null;
  isWarning: boolean;
  searchText: string;
};

type Labels = {
  sectionSummary: string;
  sectionTriage: string;
  sectionDunning: string;
  sectionAging: string;
  sectionStatus: string;
  sectionDrilldown: string;
  totalOpenCount: string;
  overdueCount: string;
  priorityHigh: string;
  priorityMedium: string;
  priorityLow: string;
  dunningEligibleSummary: string;
  dunningRowOpenItems: string;
  dunningHandoverAction: string;
  agingBucketLabel: (bucket: AgingBucket) => string;
  statusOpen: string;
  statusPartial: string;
  statusOverdue: string;
  collectionsWorklist: string;
  dunningQueueTitle: string;
  overdueOnly: string;
  dunningHandover: string;
  invoicesList: string;
};

const AGING_ORDER: AgingBucket[] = ["current", "1_30", "31_60", "61_90", "90_plus"];

const SECTION_ORDER: Record<ReceivablesReportingSectionKey, number> = {
  summary: 0,
  triage: 1,
  dunning: 2,
  aging: 3,
  status: 4,
  drilldown: 5,
};

function rowSearchText(parts: (string | number | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

function emptyAmount(): ReceivablesReportingAmount {
  return { kind: "empty" };
}

function minorAmount(minor: number, currencyCode: string): ReceivablesReportingAmount {
  if (minor <= 0) return emptyAmount();
  return { kind: "minor", minor, currencyCode };
}

function priorityAmount(sumCents: number, displayCurrencyCode: string): ReceivablesReportingAmount {
  if (sumCents <= 0) return emptyAmount();
  return { kind: "minor", minor: sumCents, currencyCode: displayCurrencyCode };
}

function aggregatesOpenAmount(
  aggregates: ReceivablesReportingPageData["aggregates"],
  displayCurrencyCode: string,
  kind: "open" | "overdue",
): ReceivablesReportingAmount {
  const count = kind === "open" ? aggregates.openCount : aggregates.overdueCount;
  if (count === 0) return emptyAmount();

  const sumCents = kind === "open" ? aggregates.sumOpenCents : aggregates.sumOverdueCents;
  if (sumCents != null) {
    return minorAmount(
      sumCents,
      aggregates.byCurrency[0]?.currencyCode ?? displayCurrencyCode,
    );
  }

  const byCurrency = aggregates.byCurrency
    .map((slice) => ({
      currencyCode: slice.currencyCode,
      sumMinor: kind === "open" ? slice.sumOpenMinor : slice.sumOverdueMinor,
    }))
    .filter((slice) => slice.sumMinor > 0);

  if (byCurrency.length === 0) return emptyAmount();

  return {
    kind: "openAggregate",
    aggregate: {
      byCurrency,
      unifiedSumMinor: null,
      unifiedCurrencyCode: null,
      valuationMode: aggregates.valuationMode,
    },
  };
}

export function defaultReceivablesReportingSectionOrder(
  a: ReceivablesReportingTableRow,
  b: ReceivablesReportingTableRow,
): number {
  const sectionDiff = SECTION_ORDER[a.sectionKey] - SECTION_ORDER[b.sectionKey];
  if (sectionDiff !== 0) return sectionDiff;
  return a.id.localeCompare(b.id);
}

export function buildReceivablesReportingTableRows(
  data: ReceivablesReportingPageData,
  labels: Labels,
  displayCurrencyCode: string,
): ReceivablesReportingTableRow[] {
  const { aggregates, agingBuckets, statusSummary, prioritySummaries, dunningEligible, dunningEligibleList } =
    data;

  const rows: ReceivablesReportingTableRow[] = [
    {
      id: "summary-open-total",
      sectionKey: "summary",
      sectionLabel: labels.sectionSummary,
      metricLabel: labels.totalOpenCount,
      count: aggregates.openCount,
      amount: aggregatesOpenAmount(aggregates, displayCurrencyCode, "open"),
      href: Routes.finance.openItems,
      drillLabel: labels.collectionsWorklist,
      isWarning: false,
      searchText: rowSearchText([labels.sectionSummary, labels.totalOpenCount]),
    },
    {
      id: "summary-overdue",
      sectionKey: "summary",
      sectionLabel: labels.sectionSummary,
      metricLabel: labels.overdueCount,
      count: aggregates.overdueCount,
      amount: aggregatesOpenAmount(aggregates, displayCurrencyCode, "overdue"),
      href: `${Routes.finance.openItems}?overdue=1`,
      drillLabel: labels.overdueOnly,
      isWarning: true,
      searchText: rowSearchText([labels.sectionSummary, labels.overdueCount]),
    },
  ];

  for (const band of ["high", "medium", "low"] as const) {
    const summary = prioritySummaries.find((p) => p.band === band);
    const bandLabel =
      band === "high"
        ? labels.priorityHigh
        : band === "medium"
          ? labels.priorityMedium
          : labels.priorityLow;
    rows.push({
      id: `triage-${band}`,
      sectionKey: "triage",
      sectionLabel: labels.sectionTriage,
      metricLabel: bandLabel,
      count: summary?.count ?? 0,
      amount: priorityAmount(summary?.sumCents ?? 0, displayCurrencyCode),
      href: `${Routes.finance.openItems}?priority=${band}`,
      drillLabel: labels.collectionsWorklist,
      isWarning: band === "high",
      searchText: rowSearchText([labels.sectionTriage, bandLabel]),
    });
  }

  if (dunningEligible.eligibleCount > 0) {
    rows.push({
      id: "dunning-summary",
      sectionKey: "dunning",
      sectionLabel: labels.sectionDunning,
      metricLabel: labels.dunningEligibleSummary,
      count: dunningEligible.eligibleCount,
      amount: {
        kind: "openAggregate",
        aggregate: dunningEligible,
      },
      href: `${Routes.finance.openItems}?dunning=1`,
      drillLabel: labels.dunningQueueTitle,
      isWarning: true,
      searchText: rowSearchText([labels.sectionDunning, labels.dunningEligibleSummary]),
    });

    for (const row of dunningEligibleList) {
      const invoiceLabel = row.invoice_number ?? row.id.slice(0, 8);
      const metricLabel = `${invoiceLabel} · ${row.customer_name ?? "—"}`;
      rows.push({
        id: `dunning-row-${row.id}`,
        sectionKey: "dunning",
        sectionLabel: labels.sectionDunning,
        metricLabel,
        count: row.days_overdue,
        amount: minorAmount(row.open_amount_cents, row.currency_code),
        href: Routes.finance.invoice(row.id),
        drillLabel: labels.dunningHandoverAction,
        isWarning: true,
        searchText: rowSearchText([
          labels.sectionDunning,
          metricLabel,
          row.customer_name,
          row.days_overdue,
        ]),
      });
    }
  }

  for (const bucket of AGING_ORDER) {
    const bucketRow = agingBuckets.find((b) => b.bucket === bucket);
    if (!bucketRow) continue;
    rows.push({
      id: `aging-${bucket}`,
      sectionKey: "aging",
      sectionLabel: labels.sectionAging,
      metricLabel: labels.agingBucketLabel(bucket),
      count: bucketRow.count,
      amount: bucketRow.count > 0 ? { kind: "openAggregate", aggregate: bucketRow } : emptyAmount(),
      href: `${Routes.finance.openItems}?aging=${bucket}`,
      drillLabel: labels.collectionsWorklist,
      isWarning: bucket === "61_90" || bucket === "90_plus",
      searchText: rowSearchText([labels.sectionAging, labels.agingBucketLabel(bucket)]),
    });
  }

  for (const statusRow of statusSummary) {
    const statusLabel =
      statusRow.status === "open"
        ? labels.statusOpen
        : statusRow.status === "partial"
          ? labels.statusPartial
          : labels.statusOverdue;
    rows.push({
      id: `status-${statusRow.status}`,
      sectionKey: "status",
      sectionLabel: labels.sectionStatus,
      metricLabel: statusLabel,
      count: statusRow.count,
      amount:
        statusRow.count > 0 ? { kind: "openAggregate", aggregate: statusRow } : emptyAmount(),
      href: `${Routes.finance.openItems}?status=${statusRow.status}`,
      drillLabel: labels.collectionsWorklist,
      isWarning: statusRow.status === "overdue",
      searchText: rowSearchText([labels.sectionStatus, statusLabel]),
    });
  }

  const drilldowns: {
    id: string;
    metric: string;
    href: string;
    drill: string;
    warning?: boolean;
  }[] = [
    {
      id: "drill-worklist",
      metric: labels.collectionsWorklist,
      href: Routes.finance.openItems,
      drill: labels.collectionsWorklist,
    },
    {
      id: "drill-dunning-queue",
      metric: labels.dunningQueueTitle,
      href: `${Routes.finance.openItems}?dunning=1`,
      drill: labels.dunningQueueTitle,
      warning: true,
    },
    {
      id: "drill-overdue",
      metric: labels.overdueOnly,
      href: `${Routes.finance.openItems}?overdue=1`,
      drill: labels.overdueOnly,
      warning: true,
    },
    {
      id: "drill-dunning-handover",
      metric: labels.dunningHandover,
      href: financeDunningNewHandover("receivables"),
      drill: labels.dunningHandover,
    },
    {
      id: "drill-invoices",
      metric: labels.invoicesList,
      href: Routes.finance.invoicesCore,
      drill: labels.invoicesList,
    },
  ];

  for (const drill of drilldowns) {
    rows.push({
      id: drill.id,
      sectionKey: "drilldown",
      sectionLabel: labels.sectionDrilldown,
      metricLabel: drill.metric,
      count: null,
      amount: emptyAmount(),
      href: drill.href,
      drillLabel: drill.drill,
      isWarning: drill.warning ?? false,
      searchText: rowSearchText([labels.sectionDrilldown, drill.metric]),
    });
  }

  return rows;
}

export function annotateReceivablesReportingSectionSpans(
  rows: readonly ReceivablesReportingTableRow[],
): (ReceivablesReportingTableRow & { showSectionCell: boolean; sectionRowSpan: number })[] {
  const sectionCounts = new Map<string, number>();
  for (const row of rows) {
    sectionCounts.set(row.sectionKey, (sectionCounts.get(row.sectionKey) ?? 0) + 1);
  }

  const seenSection = new Set<string>();
  return rows.map((row) => {
    const showSectionCell = !seenSection.has(row.sectionKey);
    if (showSectionCell) seenSection.add(row.sectionKey);
    return {
      ...row,
      showSectionCell,
      sectionRowSpan: sectionCounts.get(row.sectionKey) ?? 1,
    };
  });
}

export function dunningHandoverHrefForRow(row: OpenItemRow): string {
  return financeDunningNewHandover(
    "receivables",
    row.legacy_dunning_bridge?.finance_invoice_id
      ? { prefillFinanceInvoiceId: row.legacy_dunning_bridge.finance_invoice_id }
      : undefined,
  );
}

export function dunningOpenItemsHrefForRow(row: OpenItemRow): string {
  return `${Routes.finance.openItems}?dunning=1&customer=${encodeURIComponent(row.customer_id)}`;
}
