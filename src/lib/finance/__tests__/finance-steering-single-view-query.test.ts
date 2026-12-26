import { describe, expect, it } from "vitest";
import {
  computePriorPeriodWindow,
  FINANCE_STEERING_SINGLE_VIEW_DEFAULTS,
  normalizeFinanceSteeringSingleViewQuery,
  parseFinanceSteeringSingleViewQuery,
  resolveFinanceSteeringSingleViewComparison,
  serializeFinanceSteeringSingleViewQuery,
  singleViewQueryToFinanceSteeringQuery,
} from "../finance-steering-single-view-query";

describe("finance-steering-single-view-query", () => {
  it("roundtrips normalize → serialize → parse for stable defaults", () => {
    const q = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
      preset: "custom",
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    const sp = serializeFinanceSteeringSingleViewQuery(q);
    const again = parseFinanceSteeringSingleViewQuery(Object.fromEntries(sp.entries()));
    expect(again.dateFrom).toBe(q.dateFrom);
    expect(again.dateTo).toBe(q.dateTo);
    expect(again.granularity).toBe(q.granularity);
    expect(again.primaryMetric).toBe("cash_in");
  });

  it("swaps inverted date range on normalize", () => {
    const q = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-02-01",
      dateTo: "2026-01-01",
      preset: "custom",
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    expect(q.dateFrom).toBe("2026-01-01");
    expect(q.dateTo).toBe("2026-02-01");
  });

  it("maps to finance steering query with succeeded payments", () => {
    const q = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
      preset: "custom",
      granularity: "week",
      customer: "aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee",
      status: "overdue",
      primaryMetric: "cash_out_executed",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    const fs = singleViewQueryToFinanceSteeringQuery(q);
    expect(fs.from).toBe("2026-01-01");
    expect(fs.to).toBe("2026-01-31");
    expect(fs.granularity).toBe("week");
    expect(fs.customerId).toBe("aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee");
    expect(fs.receivablesStatus).toBe("overdue");
    expect(fs.paymentStatus).toBe("succeeded");
  });

  it("uses preset when from/to omitted", () => {
    const q = parseFinanceSteeringSingleViewQuery({ preset: "30d" });
    expect(q.preset).toBe("30d");
    expect(q.dateFrom <= q.dateTo).toBe(true);
    expect(q.primaryMetric).toBe(FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.primaryMetric);
  });

  it("computePriorPeriodWindow shifts by inclusive span", () => {
    const p = computePriorPeriodWindow("2026-01-01", "2026-01-31");
    expect(p).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });

  it("resolveFinanceSteeringSingleViewComparison blocks reference_a_vs_b", () => {
    const q = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
      preset: "custom",
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "reference_a_vs_b",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    const r = resolveFinanceSteeringSingleViewComparison(q);
    expect(r.chartCompareMode).toBe("none");
    expect(r.blockedReasonKey).toContain("referencePair");
  });

  it("resolveFinanceSteeringSingleViewComparison enables period_vs_period when valid", () => {
    const q = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-01-01",
      dateTo: "2026-03-31",
      preset: "custom",
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "period_vs_period",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    const r = resolveFinanceSteeringSingleViewComparison(q);
    expect(r.chartCompareMode).toBe("period_vs_period");
    expect(r.priorWindow).toEqual({ from: "2025-10-03", to: "2025-12-31" });
    expect(r.blockedReasonKey).toBeUndefined();
  });

  it("resolveFinanceSteeringSingleViewComparison blocks metric_vs_metric without secondary", () => {
    const q = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
      preset: "custom",
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "metric_vs_metric",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    const r = resolveFinanceSteeringSingleViewComparison(q);
    expect(r.chartCompareMode).toBe("none");
    expect(r.blockedReasonKey).toContain("metricVsNeedsSecondary");
  });
});
