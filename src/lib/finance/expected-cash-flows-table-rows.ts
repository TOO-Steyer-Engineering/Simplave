import type {
  OpenAmountMinorByCurrencyAggregate,
  PaymentInflowWindowAggregate,
} from "@/lib/finance/finance-currency-aggregation";
import type { ExpectedCashFlowsPageData } from "@/lib/finance/finance-expected-cash-flows-types";

export type ExpectedCashFlowTier = "expected" | "limited" | "reference";

export type ExpectedCashFlowAmount =
  | { kind: "openAggregate"; aggregate: OpenAmountMinorByCurrencyAggregate }
  | { kind: "minor"; minor: number; currencyCode: string }
  | { kind: "cashIn"; aggregate: PaymentInflowWindowAggregate };

export type ExpectedCashFlowTableRow = {
  id: string;
  sectionKey: string;
  sectionLabel: string;
  tier: ExpectedCashFlowTier;
  tierLabel: string;
  metricLabel: string;
  amount: ExpectedCashFlowAmount;
  count: number | null;
  href: string | null;
  drillLabel: string | null;
  isWarning: boolean;
  searchText: string;
};

type Labels = {
  observedReferenceTitle: string;
  observedStripCashInLabel: string;
  observedStripExecutedLabel: string;
  inflowTitle: string;
  inflowOpenTotal: string;
  inflowOverdue: string;
  inflowDueToday: string;
  inflowNotDue: string;
  inflowNoDueDate: string;
  outflowTitle: string;
  outNotYetDue: string;
  outDueToday: string;
  outOverdue: string;
  outNoDueDate: string;
  plannedTitle: string;
  tierBadgeExpectedCandidate: string;
  tierBadgeExpectedLimited: string;
  tierBadgeObservedOnly: string;
  drillOpenItems: string;
  drillApList: string;
  drillPaymentsList: string;
  drillVendorRuns: string;
};

type Hrefs = {
  openItems: string;
  openItemsOverdue: string;
  openItemsNotDue: string;
  openItemsNoDueDate: string;
  apNotYetDue: string;
  apDueToday: string;
  apOverdue: string;
  apNoDueDate: string;
  drillApList: string;
  paymentsList: string;
  vendorRuns: string;
};

function rowSearchText(parts: (string | number | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export function buildExpectedCashFlowTableRows(
  data: ExpectedCashFlowsPageData,
  labels: Labels,
  hrefs: Hrefs,
): ExpectedCashFlowTableRow[] {
  const { central: d, arDisplay, apDisplay } = data;
  const ar = arDisplay.snapshot;
  const agg = apDisplay.aggregates;
  const planned = d.ap.plannedOutflow;
  const executed = d.ap.executedOutflow;
  const cashIn = d.cashIn;

  const rows: ExpectedCashFlowTableRow[] = [
    {
      id: "observed-cash-in",
      sectionKey: "observed",
      sectionLabel: labels.observedReferenceTitle,
      tier: "reference",
      tierLabel: labels.tierBadgeObservedOnly,
      metricLabel: labels.observedStripCashInLabel,
      amount: { kind: "cashIn", aggregate: cashIn },
      count: cashIn.paymentCount,
      href: hrefs.paymentsList,
      drillLabel: labels.drillPaymentsList,
      isWarning: false,
      searchText: rowSearchText([
        labels.observedReferenceTitle,
        labels.observedStripCashInLabel,
        labels.tierBadgeObservedOnly,
      ]),
    },
    {
      id: "observed-executed-outflow",
      sectionKey: "observed",
      sectionLabel: labels.observedReferenceTitle,
      tier: "reference",
      tierLabel: labels.tierBadgeObservedOnly,
      metricLabel: labels.observedStripExecutedLabel,
      amount: { kind: "minor", minor: executed.sumMinor, currencyCode: executed.currencyCode },
      count: executed.rowCount,
      href: hrefs.vendorRuns,
      drillLabel: labels.drillVendorRuns,
      isWarning: false,
      searchText: rowSearchText([
        labels.observedReferenceTitle,
        labels.observedStripExecutedLabel,
        labels.tierBadgeObservedOnly,
      ]),
    },
    {
      id: "inflow-open-total",
      sectionKey: "inflow",
      sectionLabel: labels.inflowTitle,
      tier: "expected",
      tierLabel: labels.tierBadgeExpectedCandidate,
      metricLabel: labels.inflowOpenTotal,
      amount: { kind: "openAggregate", aggregate: ar.openTotal },
      count: ar.openCount,
      href: hrefs.openItems,
      drillLabel: labels.drillOpenItems,
      isWarning: false,
      searchText: rowSearchText([labels.inflowTitle, labels.inflowOpenTotal, labels.tierBadgeExpectedCandidate]),
    },
    {
      id: "inflow-overdue",
      sectionKey: "inflow",
      sectionLabel: labels.inflowTitle,
      tier: "expected",
      tierLabel: labels.tierBadgeExpectedCandidate,
      metricLabel: labels.inflowOverdue,
      amount: { kind: "openAggregate", aggregate: ar.overdue },
      count: ar.overdueCount,
      href: hrefs.openItemsOverdue,
      drillLabel: labels.drillOpenItems,
      isWarning: true,
      searchText: rowSearchText([labels.inflowTitle, labels.inflowOverdue, labels.tierBadgeExpectedCandidate]),
    },
    {
      id: "inflow-due-today",
      sectionKey: "inflow",
      sectionLabel: labels.inflowTitle,
      tier: "expected",
      tierLabel: labels.tierBadgeExpectedCandidate,
      metricLabel: labels.inflowDueToday,
      amount: { kind: "openAggregate", aggregate: ar.dueToday },
      count: ar.dueTodayCount,
      href: hrefs.openItems,
      drillLabel: labels.drillOpenItems,
      isWarning: false,
      searchText: rowSearchText([labels.inflowTitle, labels.inflowDueToday, labels.tierBadgeExpectedCandidate]),
    },
    {
      id: "inflow-not-due",
      sectionKey: "inflow",
      sectionLabel: labels.inflowTitle,
      tier: "expected",
      tierLabel: labels.tierBadgeExpectedCandidate,
      metricLabel: labels.inflowNotDue,
      amount: { kind: "openAggregate", aggregate: ar.notDueYet },
      count: ar.notDueYetCount,
      href: hrefs.openItemsNotDue,
      drillLabel: labels.drillOpenItems,
      isWarning: false,
      searchText: rowSearchText([labels.inflowTitle, labels.inflowNotDue, labels.tierBadgeExpectedCandidate]),
    },
    {
      id: "outflow-not-yet-due",
      sectionKey: "outflow",
      sectionLabel: labels.outflowTitle,
      tier: "expected",
      tierLabel: labels.tierBadgeExpectedCandidate,
      metricLabel: labels.outNotYetDue,
      amount: { kind: "minor", minor: agg.openTotalMinor, currencyCode: apDisplay.currencyCode },
      count: agg.openCount,
      href: hrefs.apNotYetDue,
      drillLabel: labels.drillApList,
      isWarning: false,
      searchText: rowSearchText([labels.outflowTitle, labels.outNotYetDue, labels.tierBadgeExpectedCandidate]),
    },
    {
      id: "outflow-due-today",
      sectionKey: "outflow",
      sectionLabel: labels.outflowTitle,
      tier: "expected",
      tierLabel: labels.tierBadgeExpectedCandidate,
      metricLabel: labels.outDueToday,
      amount: { kind: "minor", minor: agg.dueTodayTotalMinor, currencyCode: apDisplay.currencyCode },
      count: agg.dueTodayCount,
      href: hrefs.apDueToday,
      drillLabel: labels.drillApList,
      isWarning: false,
      searchText: rowSearchText([labels.outflowTitle, labels.outDueToday, labels.tierBadgeExpectedCandidate]),
    },
    {
      id: "outflow-overdue",
      sectionKey: "outflow",
      sectionLabel: labels.outflowTitle,
      tier: "expected",
      tierLabel: labels.tierBadgeExpectedCandidate,
      metricLabel: labels.outOverdue,
      amount: { kind: "minor", minor: agg.overdueTotalMinor, currencyCode: apDisplay.currencyCode },
      count: agg.overdueCount,
      href: hrefs.apOverdue,
      drillLabel: labels.drillApList,
      isWarning: true,
      searchText: rowSearchText([labels.outflowTitle, labels.outOverdue, labels.tierBadgeExpectedCandidate]),
    },
    {
      id: "outflow-no-due-date",
      sectionKey: "outflow",
      sectionLabel: labels.outflowTitle,
      tier: "expected",
      tierLabel: labels.tierBadgeExpectedCandidate,
      metricLabel: labels.outNoDueDate,
      amount: { kind: "minor", minor: agg.noDueDateTotalMinor, currencyCode: apDisplay.currencyCode },
      count: agg.noDueDateCount,
      href: hrefs.apNoDueDate,
      drillLabel: labels.drillApList,
      isWarning: false,
      searchText: rowSearchText([labels.outflowTitle, labels.outNoDueDate, labels.tierBadgeExpectedCandidate]),
    },
    {
      id: "planned-outflow",
      sectionKey: "planned",
      sectionLabel: labels.plannedTitle,
      tier: "limited",
      tierLabel: labels.tierBadgeExpectedLimited,
      metricLabel: labels.plannedTitle,
      amount: { kind: "minor", minor: planned.sumMinor, currencyCode: planned.currencyCode },
      count: planned.rowCount,
      href: hrefs.vendorRuns,
      drillLabel: labels.drillVendorRuns,
      isWarning: false,
      searchText: rowSearchText([labels.plannedTitle, labels.tierBadgeExpectedLimited]),
    },
  ];

  if (ar.openNoDueDateCount > 0) {
    rows.splice(6, 0, {
      id: "inflow-no-due-date",
      sectionKey: "inflow",
      sectionLabel: labels.inflowTitle,
      tier: "expected",
      tierLabel: labels.tierBadgeExpectedCandidate,
      metricLabel: labels.inflowNoDueDate,
      amount: { kind: "openAggregate", aggregate: ar.openNoDueDate },
      count: ar.openNoDueDateCount,
      href: hrefs.openItemsNoDueDate,
      drillLabel: labels.drillOpenItems,
      isWarning: false,
      searchText: rowSearchText([labels.inflowTitle, labels.inflowNoDueDate, labels.tierBadgeExpectedCandidate]),
    });
  }

  return rows;
}

export function annotateExpectedCashFlowSectionSpans(
  rows: readonly ExpectedCashFlowTableRow[],
): (ExpectedCashFlowTableRow & {
  showSectionCell: boolean;
  sectionRowSpan: number;
  showTierCell: boolean;
  tierRowSpan: number;
})[] {
  const sectionCounts = new Map<string, number>();
  for (const row of rows) {
    sectionCounts.set(row.sectionKey, (sectionCounts.get(row.sectionKey) ?? 0) + 1);
  }

  const tierSpans = new Array<number>(rows.length).fill(1);
  const showTierCell = new Array<boolean>(rows.length).fill(true);

  let index = 0;
  while (index < rows.length) {
    let span = 1;
    while (
      index + span < rows.length &&
      rows[index + span].sectionKey === rows[index].sectionKey &&
      rows[index + span].tier === rows[index].tier
    ) {
      span += 1;
    }
    tierSpans[index] = span;
    for (let offset = 1; offset < span; offset += 1) {
      showTierCell[index + offset] = false;
    }
    index += span;
  }

  const seenSection = new Set<string>();
  return rows.map((row, rowIndex) => {
    const showSectionCell = !seenSection.has(row.sectionKey);
    if (showSectionCell) seenSection.add(row.sectionKey);
    return {
      ...row,
      showSectionCell,
      sectionRowSpan: sectionCounts.get(row.sectionKey) ?? 1,
      showTierCell: showTierCell[rowIndex],
      tierRowSpan: tierSpans[rowIndex],
    };
  });
}
