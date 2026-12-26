import { describe, expect, it } from "vitest";
import {
  aggregateOpenAmountCentsByCurrency,
  aggregatePaymentRowsToWindow,
  foldPaymentInflowBucketsWindow,
  formatOpenAmountMinorAggregateForDisplay,
  mergeOpenReceivableLines,
  normalizeFinanceCurrencyCode,
} from "../finance-currency-aggregation";

describe("finance-currency-aggregation (A3)", () => {
  it("normalizeFinanceCurrencyCode falls back to EUR", () => {
    expect(normalizeFinanceCurrencyCode("")).toBe("EUR");
    expect(normalizeFinanceCurrencyCode("  chf ")).toBe("CHF");
  });

  it("aggregatePaymentRowsToWindow splits by currency_code", () => {
    const agg = aggregatePaymentRowsToWindow([
      { amount: 1, currency_code: "EUR" },
      { amount: 2, currency_code: "USD" },
    ]);
    expect(agg.valuationMode).toBe("mixed_without_total");
    expect(agg.unifiedTotalMinor).toBeNull();
    expect(agg.paymentCount).toBe(2);
    expect(agg.byCurrency.map((s) => s.currencyCode).sort()).toEqual(["EUR", "USD"]);
  });

  it("aggregatePaymentRowsToWindow yields unified total for single currency", () => {
    const agg = aggregatePaymentRowsToWindow([
      { amount: 1.5, currency_code: "EUR" },
      { amount: 0.5, currency_code: "EUR" },
    ]);
    expect(agg.valuationMode).toBe("per_currency_split");
    expect(agg.unifiedTotalMinor).toBe(200);
    expect(agg.unifiedTotalCurrencyCode).toBe("EUR");
  });

  it("foldPaymentInflowBucketsWindow matches row-level aggregation", () => {
    const buckets = [
      {
        key: "a",
        label: "a",
        byCurrency: [{ currencyCode: "EUR", sumMinor: 100, count: 1 }],
      },
      {
        key: "b",
        label: "b",
        byCurrency: [{ currencyCode: "EUR", sumMinor: 100, count: 2 }],
      },
    ];
    const fromBuckets = foldPaymentInflowBucketsWindow(buckets);
    const fromRows = aggregatePaymentRowsToWindow([
      { amount: 1, currency_code: "EUR" },
      { amount: 0.5, currency_code: "EUR" },
      { amount: 0.5, currency_code: "EUR" },
    ]);
    expect(fromBuckets.unifiedTotalMinor).toBe(fromRows.unifiedTotalMinor);
    expect(fromBuckets.paymentCount).toBe(fromRows.paymentCount);
  });

  it("mergeOpenReceivableLines is mixed when multiple open currencies", () => {
    const m = mergeOpenReceivableLines([
      { open_amount_cents: 100, is_overdue: false, currency_code: "EUR" },
      { open_amount_cents: 200, is_overdue: true, currency_code: "USD" },
    ]);
    expect(m.valuationMode).toBe("mixed_without_total");
    expect(m.unifiedOpenMinor).toBeNull();
    expect(m.openCount).toBe(2);
    expect(m.overdueCount).toBe(1);
  });

  it("aggregateOpenAmountCentsByCurrency matches payment-window semantics for mixed/single", () => {
    const mixed = aggregateOpenAmountCentsByCurrency([
      { open_amount_cents: 100, currency_code: "EUR" },
      { open_amount_cents: 200, currency_code: "USD" },
    ]);
    expect(mixed.valuationMode).toBe("mixed_without_total");
    expect(mixed.unifiedSumMinor).toBeNull();

    const single = aggregateOpenAmountCentsByCurrency([
      { open_amount_cents: 50, currency_code: "EUR" },
      { open_amount_cents: 50, currency_code: "EUR" },
    ]);
    expect(single.unifiedSumMinor).toBe(100);
    expect(single.unifiedCurrencyCode).toBe("EUR");
  });

  it("formatOpenAmountMinorAggregateForDisplay does not emit a single total when mixed", () => {
    const mixed = aggregateOpenAmountCentsByCurrency([
      { open_amount_cents: 100, currency_code: "EUR" },
      { open_amount_cents: 200, currency_code: "USD" },
    ]);
    const s = formatOpenAmountMinorAggregateForDisplay(mixed, (c, code) => `${c}:${code}`);
    expect(s).toContain("100:EUR");
    expect(s).toContain("200:USD");
    expect(s).toContain(" · ");
  });
});
