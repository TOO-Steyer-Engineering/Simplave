import { describe, expect, it } from "vitest";
import { sumPaymentInflowBucketsWindow } from "@/lib/finance/finance-steering";

describe("sumPaymentInflowBucketsWindow (FMAT1 / A3)", () => {
  it("merges bucket slices per currency and exposes unified total when single currency", () => {
    const buckets = [
      {
        key: "2025-01",
        label: "2025-01",
        byCurrency: [{ currencyCode: "EUR", sumMinor: 100_00, count: 2 }],
      },
      {
        key: "2025-02",
        label: "2025-02",
        byCurrency: [{ currencyCode: "EUR", sumMinor: 50_00, count: 1 }],
      },
    ];
    expect(sumPaymentInflowBucketsWindow(buckets)).toEqual({
      paymentCount: 3,
      byCurrency: [{ currencyCode: "EUR", sumMinor: 150_00, count: 3 }],
      unifiedTotalMinor: 150_00,
      unifiedTotalCurrencyCode: "EUR",
      valuationMode: "per_currency_split",
    });
  });

  it("returns mixed_without_total when multiple active currencies", () => {
    const buckets = [
      {
        key: "2025-01",
        label: "2025-01",
        byCurrency: [
          { currencyCode: "EUR", sumMinor: 100, count: 1 },
          { currencyCode: "USD", sumMinor: 200, count: 1 },
        ],
      },
    ];
    const agg = sumPaymentInflowBucketsWindow(buckets);
    expect(agg.valuationMode).toBe("mixed_without_total");
    expect(agg.unifiedTotalMinor).toBeNull();
    expect(agg.unifiedTotalCurrencyCode).toBeNull();
    expect(agg.paymentCount).toBe(2);
  });

  it("returns zero state for empty buckets", () => {
    expect(sumPaymentInflowBucketsWindow([])).toEqual({
      paymentCount: 0,
      byCurrency: [],
      unifiedTotalMinor: 0,
      unifiedTotalCurrencyCode: null,
      valuationMode: "per_currency_split",
    });
  });
});
