import { describe, expect, it } from "vitest";
import {
  aggregateExecutedOutflowRowsIntoBuckets,
  sumExecutedOutflowSeriesWindow,
} from "../finance-outflow-time-series-loader";
import { OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS } from "../finance-outflow-time-series-foundation";
import { evaluateOutflowSeriesAxisGranularityPolicy } from "../finance-outflow-time-series-foundation";
import { isGranularityAllowedForTrendMetric } from "../finance-trend-comparison-foundation";
import { parseFinanceTrendComparisonQuery, serializeFinanceTrendComparisonQuery } from "../finance-trend-comparison-query";

describe("finance-outflow-time-series-loader", () => {
  it("aggregates executed rows into week buckets (UTC Monday)", () => {
    const keys = ["2025-01-06", "2025-01-13"];
    const rows = [
      { executed_at: "2025-01-07T12:00:00.000Z", amount_gross: "100.00", currency_code: "EUR" },
      { executed_at: "2025-01-14T10:00:00.000Z", amount_gross: "50.00", currency_code: "EUR" },
    ];
    const buckets = aggregateExecutedOutflowRowsIntoBuckets(rows, keys, "week", "EUR", "EUR");
    expect(buckets[0].sumMinor).toBe(10000);
    expect(buckets[0].count).toBe(1);
    expect(buckets[1].sumMinor).toBe(5000);
    expect(buckets[1].count).toBe(1);
  });

  it("foundation allows executed outflow series granularity week/month", () => {
    expect(evaluateOutflowSeriesAxisGranularityPolicy("cash_out_executed", "week").foundationBucketAllowed).toBe(
      true
    );
    expect(evaluateOutflowSeriesAxisGranularityPolicy("planned_outflow", "week").foundationBucketAllowed).toBe(
      false
    );
  });

  it("trend foundation and outflow axis policy agree for cash_out_executed day/week/month", () => {
    for (const g of ["day", "week", "month"] as const) {
      expect(isGranularityAllowedForTrendMetric("cash_out_executed", g).allowed).toBe(
        evaluateOutflowSeriesAxisGranularityPolicy("cash_out_executed", g).foundationBucketAllowed
      );
    }
  });

  it("sumExecutedOutflowSeriesWindow summiert Buckets der dominanten Währung (FROAD1)", () => {
    const series = {
      metricId: "cash_out_executed" as const,
      timeAnchor: "executed_at" as const,
      granularity: "month" as const,
      buckets: [
        { key: "2025-01", label: "2025-01", sumMinor: 10000, count: 2 },
        { key: "2025-02", label: "2025-02", sumMinor: 5000, count: 1 },
      ],
      displayCurrencyCode: "EUR",
      mixedCurrencyInWindow: false,
      mixedCurrencySeriesPolicyAllowed: true,
      distinctCurrencyCodes: ["EUR"],
      foundationScopeReasonCode: OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS,
    };
    expect(sumExecutedOutflowSeriesWindow(series)).toEqual({ totalMinor: 15000, lineCount: 3 });
  });
});

describe("finance-trend-comparison-query roundtrip", () => {
  it("serializes and parses shareable URL", () => {
    const q = parseFinanceTrendComparisonQuery({
      from: "2025-01-01",
      to: "2025-03-31",
      grain: "week",
    });
    const sp = serializeFinanceTrendComparisonQuery(q);
    const q2 = parseFinanceTrendComparisonQuery(Object.fromEntries(sp.entries()));
    expect(q2.from).toBe(q.from);
    expect(q2.to).toBe(q.to);
    expect(q2.granularity).toBe(q.granularity);
  });
});
