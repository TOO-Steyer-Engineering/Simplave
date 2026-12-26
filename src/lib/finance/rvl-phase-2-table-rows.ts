import type { OpenAmountMinorByCurrencyAggregate } from "@/lib/finance/finance-currency-aggregation";
import type { ReceivablesVsLiabilitiesPhase2Data } from "@/lib/finance/receivables-vs-liabilities-phase-2-service";
import type { AccountsPayableAgingBucket } from "@/lib/finance/accounts-payable-types";
import type { AgingBucket } from "@/lib/finance/open-items-service";
import {
  buildApAgingDrilldownHref,
  buildApStockDrilldownHref,
  buildOpenItemsAgingHref,
  buildOpenItemsListHref,
} from "@/lib/finance/receivables-vs-liabilities-phase-2-links";

export type RvlSectionKey =
  | "snapshotReceivables"
  | "snapshotLiabilities"
  | "due"
  | "aging";

export type RvlAmountCell =
  | { kind: "openAggregate"; aggregate: OpenAmountMinorByCurrencyAggregate }
  | { kind: "minor"; minor: number; currencyCode: string }
  | { kind: "empty" };

export type RvlPhase2TableRow = {
  id: string;
  sectionKey: RvlSectionKey;
  sectionLabel: string;
  metricLabel: string;
  receivables: RvlAmountCell;
  receivablesCount: number | null;
  receivablesHref: string | null;
  liabilities: RvlAmountCell;
  liabilitiesCount: number | null;
  liabilitiesHref: string | null;
  isWarning: boolean;
  searchText: string;
};

type Labels = {
  sectionSnapshotReceivables: string;
  sectionSnapshotLiabilities: string;
  sectionDue: string;
  sectionAging: string;
  arOpenTotal: string;
  arDueToday: string;
  arOverdue: string;
  arNotDueYet: string;
  kpiNoDueDateReceivables: string;
  apOpenLiabilities: string;
  apDueTodayLiabilities: string;
  apOverdueLiabilities: string;
  apNotDueLiabilities: string;
  apNoDueDateLiabilities: string;
  rowDueToday: string;
  rowOverdue: string;
  rowNotDueYet: string;
  rowNoDueDate: string;
  agingBucketLabel: (bucket: AccountsPayableAgingBucket) => string;
};

const AP_AGING_ORDER: AccountsPayableAgingBucket[] = [
  "current",
  "1_30",
  "31_60",
  "61_90",
  "90_plus",
];

function rowSearchText(parts: (string | number | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

function emptyCell(): RvlAmountCell {
  return { kind: "empty" };
}

export function defaultRvlSectionOrder(a: RvlPhase2TableRow, b: RvlPhase2TableRow): number {
  const order: Record<RvlSectionKey, number> = {
    snapshotReceivables: 0,
    snapshotLiabilities: 1,
    due: 2,
    aging: 3,
  };
  const sectionDiff = order[a.sectionKey] - order[b.sectionKey];
  if (sectionDiff !== 0) return sectionDiff;
  return a.id.localeCompare(b.id);
}

export function buildRvlPhase2TableRows(
  data: ReceivablesVsLiabilitiesPhase2Data,
  labels: Labels,
  displayCurrencyCode: string,
): RvlPhase2TableRow[] {
  const { query, ar, apAggregates, apTotalOpenMinor, arAging, apAging } = data;
  const apAgingByBucket = new Map(apAging.map((a) => [a.bucket, a]));

  const rows: RvlPhase2TableRow[] = [
    {
      id: "ar-open-total",
      sectionKey: "snapshotReceivables",
      sectionLabel: labels.sectionSnapshotReceivables,
      metricLabel: labels.arOpenTotal,
      receivables: { kind: "openAggregate", aggregate: ar.openTotal },
      receivablesCount: ar.openCount,
      receivablesHref: buildOpenItemsListHref(query),
      liabilities: emptyCell(),
      liabilitiesCount: null,
      liabilitiesHref: null,
      isWarning: false,
      searchText: rowSearchText([labels.sectionSnapshotReceivables, labels.arOpenTotal]),
    },
    {
      id: "ar-due-today",
      sectionKey: "snapshotReceivables",
      sectionLabel: labels.sectionSnapshotReceivables,
      metricLabel: labels.arDueToday,
      receivables: { kind: "openAggregate", aggregate: ar.dueToday },
      receivablesCount: ar.dueTodayCount,
      receivablesHref: buildOpenItemsListHref(query, { dueSlice: "due_today" }),
      liabilities: emptyCell(),
      liabilitiesCount: null,
      liabilitiesHref: null,
      isWarning: false,
      searchText: rowSearchText([labels.sectionSnapshotReceivables, labels.arDueToday]),
    },
    {
      id: "ar-overdue",
      sectionKey: "snapshotReceivables",
      sectionLabel: labels.sectionSnapshotReceivables,
      metricLabel: labels.arOverdue,
      receivables: { kind: "openAggregate", aggregate: ar.overdue },
      receivablesCount: ar.overdueCount,
      receivablesHref: buildOpenItemsListHref(query, { dueSlice: "overdue" }),
      liabilities: emptyCell(),
      liabilitiesCount: null,
      liabilitiesHref: null,
      isWarning: true,
      searchText: rowSearchText([labels.sectionSnapshotReceivables, labels.arOverdue]),
    },
    {
      id: "ar-not-due-yet",
      sectionKey: "snapshotReceivables",
      sectionLabel: labels.sectionSnapshotReceivables,
      metricLabel: labels.arNotDueYet,
      receivables: { kind: "openAggregate", aggregate: ar.notDueYet },
      receivablesCount: ar.notDueYetCount,
      receivablesHref: null,
      liabilities: emptyCell(),
      liabilitiesCount: null,
      liabilitiesHref: null,
      isWarning: false,
      searchText: rowSearchText([labels.sectionSnapshotReceivables, labels.arNotDueYet]),
    },
    {
      id: "ar-no-due-date",
      sectionKey: "snapshotReceivables",
      sectionLabel: labels.sectionSnapshotReceivables,
      metricLabel: labels.kpiNoDueDateReceivables,
      receivables: { kind: "openAggregate", aggregate: ar.openNoDueDate },
      receivablesCount: ar.openNoDueDateCount,
      receivablesHref: buildOpenItemsListHref(query, { dueSlice: "no_due_date" }),
      liabilities: emptyCell(),
      liabilitiesCount: null,
      liabilitiesHref: null,
      isWarning: false,
      searchText: rowSearchText([labels.sectionSnapshotReceivables, labels.kpiNoDueDateReceivables]),
    },
    {
      id: "ap-open-total",
      sectionKey: "snapshotLiabilities",
      sectionLabel: labels.sectionSnapshotLiabilities,
      metricLabel: labels.apOpenLiabilities,
      receivables: emptyCell(),
      receivablesCount: null,
      receivablesHref: null,
      liabilities: { kind: "minor", minor: apTotalOpenMinor, currencyCode: displayCurrencyCode },
      liabilitiesCount: null,
      liabilitiesHref: buildApStockDrilldownHref(query, "open_liabilities"),
      isWarning: false,
      searchText: rowSearchText([labels.sectionSnapshotLiabilities, labels.apOpenLiabilities]),
    },
    {
      id: "ap-due-today",
      sectionKey: "snapshotLiabilities",
      sectionLabel: labels.sectionSnapshotLiabilities,
      metricLabel: labels.apDueTodayLiabilities,
      receivables: emptyCell(),
      receivablesCount: null,
      receivablesHref: null,
      liabilities: {
        kind: "minor",
        minor: apAggregates.dueTodayTotalMinor,
        currencyCode: displayCurrencyCode,
      },
      liabilitiesCount: null,
      liabilitiesHref: buildApStockDrilldownHref(query, "due_today_liabilities"),
      isWarning: false,
      searchText: rowSearchText([labels.sectionSnapshotLiabilities, labels.apDueTodayLiabilities]),
    },
    {
      id: "ap-overdue",
      sectionKey: "snapshotLiabilities",
      sectionLabel: labels.sectionSnapshotLiabilities,
      metricLabel: labels.apOverdueLiabilities,
      receivables: emptyCell(),
      receivablesCount: null,
      receivablesHref: null,
      liabilities: {
        kind: "minor",
        minor: apAggregates.overdueTotalMinor,
        currencyCode: displayCurrencyCode,
      },
      liabilitiesCount: null,
      liabilitiesHref: buildApStockDrilldownHref(query, "overdue_liabilities"),
      isWarning: true,
      searchText: rowSearchText([labels.sectionSnapshotLiabilities, labels.apOverdueLiabilities]),
    },
    {
      id: "ap-not-due-yet",
      sectionKey: "snapshotLiabilities",
      sectionLabel: labels.sectionSnapshotLiabilities,
      metricLabel: labels.apNotDueLiabilities,
      receivables: emptyCell(),
      receivablesCount: null,
      receivablesHref: null,
      liabilities: {
        kind: "minor",
        minor: apAggregates.openTotalMinor,
        currencyCode: displayCurrencyCode,
      },
      liabilitiesCount: null,
      liabilitiesHref: buildApStockDrilldownHref(query, "not_due_liabilities"),
      isWarning: false,
      searchText: rowSearchText([labels.sectionSnapshotLiabilities, labels.apNotDueLiabilities]),
    },
    {
      id: "ap-no-due-date",
      sectionKey: "snapshotLiabilities",
      sectionLabel: labels.sectionSnapshotLiabilities,
      metricLabel: labels.apNoDueDateLiabilities,
      receivables: emptyCell(),
      receivablesCount: null,
      receivablesHref: null,
      liabilities: {
        kind: "minor",
        minor: apAggregates.noDueDateTotalMinor,
        currencyCode: displayCurrencyCode,
      },
      liabilitiesCount: apAggregates.noDueDateCount,
      liabilitiesHref: buildApStockDrilldownHref(query, "no_due_date_liabilities"),
      isWarning: false,
      searchText: rowSearchText([labels.sectionSnapshotLiabilities, labels.apNoDueDateLiabilities]),
    },
    {
      id: "due-today",
      sectionKey: "due",
      sectionLabel: labels.sectionDue,
      metricLabel: labels.rowDueToday,
      receivables: { kind: "openAggregate", aggregate: ar.dueToday },
      receivablesCount: ar.dueTodayCount,
      receivablesHref: buildOpenItemsListHref(query, { dueSlice: "due_today" }),
      liabilities: {
        kind: "minor",
        minor: apAggregates.dueTodayTotalMinor,
        currencyCode: displayCurrencyCode,
      },
      liabilitiesCount: null,
      liabilitiesHref: buildApStockDrilldownHref(query, "due_today_liabilities"),
      isWarning: false,
      searchText: rowSearchText([labels.sectionDue, labels.rowDueToday]),
    },
    {
      id: "due-overdue",
      sectionKey: "due",
      sectionLabel: labels.sectionDue,
      metricLabel: labels.rowOverdue,
      receivables: { kind: "openAggregate", aggregate: ar.overdue },
      receivablesCount: ar.overdueCount,
      receivablesHref: buildOpenItemsListHref(query, { dueSlice: "overdue" }),
      liabilities: {
        kind: "minor",
        minor: apAggregates.overdueTotalMinor,
        currencyCode: displayCurrencyCode,
      },
      liabilitiesCount: null,
      liabilitiesHref: buildApStockDrilldownHref(query, "overdue_liabilities"),
      isWarning: true,
      searchText: rowSearchText([labels.sectionDue, labels.rowOverdue]),
    },
    {
      id: "due-not-due-yet",
      sectionKey: "due",
      sectionLabel: labels.sectionDue,
      metricLabel: labels.rowNotDueYet,
      receivables: { kind: "openAggregate", aggregate: ar.notDueYet },
      receivablesCount: ar.notDueYetCount,
      receivablesHref: buildOpenItemsListHref(query, { dueSlice: "not_due" }),
      liabilities: {
        kind: "minor",
        minor: apAggregates.openTotalMinor,
        currencyCode: displayCurrencyCode,
      },
      liabilitiesCount: null,
      liabilitiesHref: buildApStockDrilldownHref(query, "not_due_liabilities"),
      isWarning: false,
      searchText: rowSearchText([labels.sectionDue, labels.rowNotDueYet]),
    },
    {
      id: "due-no-due-date",
      sectionKey: "due",
      sectionLabel: labels.sectionDue,
      metricLabel: labels.rowNoDueDate,
      receivables: { kind: "openAggregate", aggregate: ar.openNoDueDate },
      receivablesCount: ar.openNoDueDateCount,
      receivablesHref: buildOpenItemsListHref(query, { dueSlice: "no_due_date" }),
      liabilities: {
        kind: "minor",
        minor: apAggregates.noDueDateTotalMinor,
        currencyCode: displayCurrencyCode,
      },
      liabilitiesCount: apAggregates.noDueDateCount,
      liabilitiesHref: buildApStockDrilldownHref(query, "no_due_date_liabilities"),
      isWarning: false,
      searchText: rowSearchText([labels.sectionDue, labels.rowNoDueDate]),
    },
  ];

  for (const bucket of AP_AGING_ORDER) {
    const arRow = arAging.find((a) => a.bucket === bucket);
    const apRow = apAgingByBucket.get(bucket);
    rows.push({
      id: `aging-${bucket}`,
      sectionKey: "aging",
      sectionLabel: labels.sectionAging,
      metricLabel: labels.agingBucketLabel(bucket),
      receivables: arRow
        ? { kind: "openAggregate", aggregate: arRow }
        : emptyCell(),
      receivablesCount: arRow?.count ?? null,
      receivablesHref: buildOpenItemsAgingHref(query, bucket as AgingBucket),
      liabilities: {
        kind: "minor",
        minor: apRow?.sumRemainingMinor ?? 0,
        currencyCode: displayCurrencyCode,
      },
      liabilitiesCount: apRow?.count ?? null,
      liabilitiesHref: buildApAgingDrilldownHref(query, bucket),
      isWarning: false,
      searchText: rowSearchText([labels.sectionAging, labels.agingBucketLabel(bucket)]),
    });
  }

  return rows;
}

export function annotateRvlPhase2SectionSpans(
  rows: readonly RvlPhase2TableRow[],
): (RvlPhase2TableRow & { showSectionCell: boolean; sectionRowSpan: number })[] {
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
