import { describe, expect, it } from "vitest";
import {
  annotateRvlPhase2SectionSpans,
  buildRvlPhase2TableRows,
  defaultRvlSectionOrder,
} from "@/lib/finance/rvl-phase-2-table-rows";
import type { ReceivablesVsLiabilitiesPhase2Data } from "@/lib/finance/receivables-vs-liabilities-phase-2-service";

const labels = {
  sectionSnapshotReceivables: "AR Snapshot",
  sectionSnapshotLiabilities: "AP Snapshot",
  sectionDue: "Due slices",
  sectionAging: "Aging",
  arOpenTotal: "AR open",
  arDueToday: "AR due today",
  arOverdue: "AR overdue",
  arNotDueYet: "AR not due",
  kpiNoDueDateReceivables: "AR no due",
  apOpenLiabilities: "AP open",
  apDueTodayLiabilities: "AP due today",
  apOverdueLiabilities: "AP overdue",
  apNotDueLiabilities: "AP not due",
  apNoDueDateLiabilities: "AP no due",
  rowDueToday: "Due today",
  rowOverdue: "Overdue",
  rowNotDueYet: "Not due yet",
  rowNoDueDate: "No due date",
  agingBucketLabel: (bucket: string) => `Bucket ${bucket}`,
};

const emptyAggregate = {
  byCurrency: [],
  unifiedSumMinor: 0,
  unifiedCurrencyCode: "EUR",
  valuationMode: "per_currency_split" as const,
};

function mockData(): ReceivablesVsLiabilitiesPhase2Data {
  return {
    query: { asOf: "2026-01-01", processFrom: "2026-01-01", processTo: "2026-01-31" },
    ar: {
      openTotal: emptyAggregate,
      openCount: 1,
      dueToday: emptyAggregate,
      dueTodayCount: 0,
      overdue: emptyAggregate,
      overdueCount: 0,
      notDueYet: emptyAggregate,
      notDueYetCount: 0,
      openNoDueDate: emptyAggregate,
      openNoDueDateCount: 0,
    },
    arAging: [],
    apAggregates: {
      dueTodayTotalMinor: 0,
      overdueTotalMinor: 0,
      openTotalMinor: 0,
      noDueDateTotalMinor: 0,
      openCount: 0,
      dueTodayCount: 0,
      overdueCount: 0,
      noDueDateCount: 0,
    },
    apTotalOpenMinor: 0,
    apAging: [],
    crossDomainCurrency: { kind: "allowed_single_currency", currencyCode: "EUR" },
  };
}

describe("buildRvlPhase2TableRows", () => {
  it("builds snapshot, due, and aging sections", () => {
    const rows = buildRvlPhase2TableRows(mockData(), labels, "EUR");
    expect(rows.length).toBe(19);
    expect(rows.filter((r) => r.sectionKey === "snapshotReceivables")).toHaveLength(5);
    expect(rows.filter((r) => r.sectionKey === "snapshotLiabilities")).toHaveLength(5);
    expect(rows.filter((r) => r.sectionKey === "due")).toHaveLength(4);
    expect(rows.filter((r) => r.sectionKey === "aging")).toHaveLength(5);
  });

  it("groups section cells with rowSpan", () => {
    const rows = buildRvlPhase2TableRows(mockData(), labels, "EUR");
    const annotated = annotateRvlPhase2SectionSpans(rows);
    const arSection = annotated.filter((r) => r.sectionKey === "snapshotReceivables");
    expect(arSection.filter((r) => r.showSectionCell)).toHaveLength(1);
    expect(arSection[0]?.sectionRowSpan).toBe(5);
  });

  it("sorts sections in canonical order", () => {
    const rows = buildRvlPhase2TableRows(mockData(), labels, "EUR");
    const sorted = [...rows].sort(defaultRvlSectionOrder);
    expect(sorted[0]?.sectionKey).toBe("snapshotReceivables");
    expect(sorted.at(-1)?.sectionKey).toBe("aging");
  });
});
