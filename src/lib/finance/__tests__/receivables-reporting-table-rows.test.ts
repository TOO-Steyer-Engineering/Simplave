import { describe, expect, it } from "vitest";
import {
  annotateReceivablesReportingSectionSpans,
  buildReceivablesReportingTableRows,
  defaultReceivablesReportingSectionOrder,
} from "@/lib/finance/receivables-reporting-table-rows";
import type { ReceivablesReportingPageData } from "@/lib/finance/receivables-reporting-types";

const labels = {
  sectionSummary: "Summary",
  sectionTriage: "Triage",
  sectionDunning: "Dunning",
  sectionAging: "Aging",
  sectionStatus: "Status",
  sectionDrilldown: "Drilldown",
  totalOpenCount: "Open total",
  overdueCount: "Overdue",
  priorityHigh: "High",
  priorityMedium: "Medium",
  priorityLow: "Low",
  dunningEligibleSummary: "Dunning eligible",
  dunningRowOpenItems: "Customer worklist",
  dunningHandoverAction: "Handover",
  agingBucketLabel: (bucket: string) => `Bucket ${bucket}`,
  statusOpen: "Open",
  statusPartial: "Partial",
  statusOverdue: "Overdue",
  collectionsWorklist: "Worklist",
  dunningQueueTitle: "Dunning queue",
  overdueOnly: "Overdue only",
  dunningHandover: "Dunning",
  invoicesList: "Invoices",
};

function mockData(): ReceivablesReportingPageData {
  const emptyAggregate = {
    byCurrency: [],
    unifiedSumMinor: 0,
    unifiedCurrencyCode: "EUR",
    valuationMode: "per_currency_split" as const,
  };

  return {
    aggregates: {
      openCount: 2,
      overdueCount: 1,
      sumOpenCents: 1000,
      sumOverdueCents: 500,
      byCurrency: [{ currencyCode: "EUR", sumOpenMinor: 1000, sumOverdueMinor: 500 }],
      valuationMode: "per_currency_split",
    },
    agingBuckets: [
      { bucket: "current", count: 1, ...emptyAggregate },
      { bucket: "1_30", count: 0, ...emptyAggregate, unifiedSumMinor: 0 },
      { bucket: "31_60", count: 0, ...emptyAggregate, unifiedSumMinor: 0 },
      { bucket: "61_90", count: 0, ...emptyAggregate, unifiedSumMinor: 0 },
      { bucket: "90_plus", count: 0, ...emptyAggregate, unifiedSumMinor: 0 },
    ],
    statusSummary: [
      { status: "open", count: 1, ...emptyAggregate },
      { status: "partial", count: 0, ...emptyAggregate, unifiedSumMinor: 0 },
      { status: "overdue", count: 1, ...emptyAggregate },
    ],
    prioritySummaries: [
      { band: "high", count: 1, sumCents: 500 },
      { band: "medium", count: 0, sumCents: 0 },
      { band: "low", count: 1, sumCents: 500 },
    ],
    dunningEligible: { eligibleCount: 0, ...emptyAggregate, unifiedSumMinor: 0 },
    dunningEligibleList: [],
  };
}

describe("buildReceivablesReportingTableRows", () => {
  it("builds summary, triage, aging, status, and drilldown sections", () => {
    const rows = buildReceivablesReportingTableRows(mockData(), labels, "EUR");
    expect(rows.some((r) => r.sectionKey === "summary")).toBe(true);
    expect(rows.filter((r) => r.sectionKey === "triage")).toHaveLength(3);
    expect(rows.filter((r) => r.sectionKey === "aging").length).toBeGreaterThan(0);
    expect(rows.filter((r) => r.sectionKey === "status")).toHaveLength(3);
    expect(rows.filter((r) => r.sectionKey === "drilldown")).toHaveLength(5);
  });

  it("groups section cells with rowSpan", () => {
    const rows = buildReceivablesReportingTableRows(mockData(), labels, "EUR");
    const annotated = annotateReceivablesReportingSectionSpans(rows);
    const summary = annotated.filter((r) => r.sectionKey === "summary");
    expect(summary.filter((r) => r.showSectionCell)).toHaveLength(1);
    expect(summary[0]?.sectionRowSpan).toBe(2);
  });

  it("sorts sections in canonical order", () => {
    const rows = buildReceivablesReportingTableRows(mockData(), labels, "EUR");
    const sorted = [...rows].sort(defaultReceivablesReportingSectionOrder);
    expect(sorted[0]?.sectionKey).toBe("summary");
  });
});
