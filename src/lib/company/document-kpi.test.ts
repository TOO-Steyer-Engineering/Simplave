import { describe, it, expect } from "vitest";
import { computeTypeKPI, computePlatformKPI } from "./document-kpi";

describe("computeTypeKPI", () => {
  it("computes KPI for a single type", () => {
    const kpi = computeTypeKPI("invoice", { draft: 3, sent: 2, paid: 5 });
    expect(kpi.total).toBe(10);
    expect(kpi.draftRate).toBeCloseTo(0.3);
    expect(kpi.completionRate).toBeCloseTo(0.7);
  });

  it("handles empty counts", () => {
    const kpi = computeTypeKPI("offer", {});
    expect(kpi.total).toBe(0);
    expect(kpi.draftRate).toBe(0);
    expect(kpi.completionRate).toBe(0);
  });

  it("counts finalized as completed", () => {
    const kpi = computeTypeKPI("credit_note", { draft: 1, finalized: 4 });
    expect(kpi.completionRate).toBeCloseTo(0.8);
  });

  it("counts accepted as completed", () => {
    const kpi = computeTypeKPI("offer", { draft: 2, accepted: 3, rejected: 1 });
    expect(kpi.total).toBe(6);
    expect(kpi.completionRate).toBeCloseTo(0.5);
  });
});

describe("computePlatformKPI", () => {
  it("aggregates across types", () => {
    const kpi = computePlatformKPI([
      { documentType: "invoice", statusCounts: { draft: 2, paid: 8 } },
      { documentType: "offer", statusCounts: { draft: 5, accepted: 5 } },
    ]);
    expect(kpi.totalDocuments).toBe(20);
    expect(kpi.overallDraftRate).toBeCloseTo(0.35);
    expect(kpi.overallCompletionRate).toBeCloseTo(0.65);
    expect(kpi.byType).toHaveLength(2);
  });

  it("handles empty input", () => {
    const kpi = computePlatformKPI([]);
    expect(kpi.totalDocuments).toBe(0);
    expect(kpi.overallDraftRate).toBe(0);
    expect(kpi.overallCompletionRate).toBe(0);
  });

  it("includes proforma_invoice type correctly", () => {
    const kpi = computePlatformKPI([
      { documentType: "proforma_invoice", statusCounts: { draft: 3, sent: 4, accepted: 3 } },
    ]);
    expect(kpi.totalDocuments).toBe(10);
    expect(kpi.overallDraftRate).toBeCloseTo(0.3);
    expect(kpi.byType).toHaveLength(1);
    expect(kpi.byType[0].documentType).toBe("proforma_invoice");
  });

  it("includes receipt type correctly", () => {
    const kpi = computePlatformKPI([
      { documentType: "receipt", statusCounts: { draft: 2, finalized: 8 } },
    ]);
    expect(kpi.totalDocuments).toBe(10);
    expect(kpi.overallDraftRate).toBeCloseTo(0.2);
    expect(kpi.overallCompletionRate).toBeCloseTo(0.8);
    expect(kpi.byType[0].documentType).toBe("receipt");
  });

  it("includes expense_receipt type correctly", () => {
    const kpi = computePlatformKPI([
      { documentType: "expense_receipt", statusCounts: { draft: 1, submitted: 3, approved: 6 } },
    ]);
    expect(kpi.totalDocuments).toBe(10);
    expect(kpi.overallDraftRate).toBeCloseTo(0.1);
    expect(kpi.overallCompletionRate).toBeCloseTo(0.6);
    expect(kpi.byType[0].documentType).toBe("expense_receipt");
  });

  it("includes payment_confirmation type correctly", () => {
    const kpi = computePlatformKPI([
      { documentType: "payment_confirmation", statusCounts: { draft: 2, confirmed: 7, void: 1 } },
    ]);
    expect(kpi.totalDocuments).toBe(10);
    expect(kpi.overallDraftRate).toBeCloseTo(0.2);
    expect(kpi.overallCompletionRate).toBeCloseTo(0.7);
    expect(kpi.byType[0].documentType).toBe("payment_confirmation");
  });
});
