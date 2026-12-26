import { describe, expect, it } from "vitest";
import type { ExecutedOutflowTimeSeriesResult } from "../finance-outflow-time-series-loader";
import { OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS } from "../finance-outflow-time-series-foundation";
import type { PaymentInflowWindowAggregate } from "../finance-currency-aggregation";
import { deriveCurrencyNoticesForSingleView } from "../finance-steering-single-view-snapshot";
import { normalizeFinanceSteeringSingleViewQuery } from "../finance-steering-single-view-query";

function emptyCashInWindow(): PaymentInflowWindowAggregate {
  return {
    paymentCount: 0,
    byCurrency: [],
    unifiedTotalMinor: 0,
    unifiedTotalCurrencyCode: null,
    valuationMode: "per_currency_split",
  };
}

function emptySeries(): ExecutedOutflowTimeSeriesResult {
  return {
    metricId: "cash_out_executed",
    timeAnchor: "executed_at",
    granularity: "month",
    buckets: [],
    displayCurrencyCode: "CHF",
    mixedCurrencyInWindow: false,
    mixedCurrencySeriesPolicyAllowed: true,
    distinctCurrencyCodes: [],
    foundationScopeReasonCode: OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS,
  };
}

describe("finance-steering-single-view-snapshot", () => {
  it("includes company notice when company filter set (A4: period no longer auto-unavailable here)", () => {
    const effective = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
      preset: "custom",
      granularity: "month",
      company: "aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "period_vs_period",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    const notices = deriveCurrencyNoticesForSingleView({
      effective,
      tenantDisplayCode: "EUR",
      outflowSeries: emptySeries(),
      cashInWindow: emptyCashInWindow(),
      openReceivables: { valuationMode: "per_currency_split" },
    });
    const kinds = notices.map((n) => n.kind);
    expect(kinds).toContain("company_filter_placeholder");
    expect(kinds).toContain("outflow_series");
  });

  it("adds mixed-window notices when cash-in or open receivables are multi-currency", () => {
    const effective = normalizeFinanceSteeringSingleViewQuery({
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
    const notices = deriveCurrencyNoticesForSingleView({
      effective,
      tenantDisplayCode: "USD",
      outflowSeries: null,
      cashInWindow: {
        paymentCount: 2,
        byCurrency: [
          { currencyCode: "EUR", sumMinor: 100, count: 1 },
          { currencyCode: "USD", sumMinor: 200, count: 1 },
        ],
        unifiedTotalMinor: null,
        unifiedTotalCurrencyCode: null,
        valuationMode: "mixed_without_total",
      },
      openReceivables: { valuationMode: "mixed_without_total" },
    });
    expect(notices.some((n) => n.kind === "cash_in_mixed_window")).toBe(true);
    expect(notices.some((n) => n.kind === "open_receivables_mixed_window")).toBe(true);
    expect(notices.some((n) => n.kind === "tenant_display")).toBe(true);
  });
});
