import { describe, expect, it } from "vitest";
import { invoiceBucketsFromItems } from "@/lib/finance/datev/invoice-buckets";

describe("invoiceBucketsFromItems", () => {
  it("groups net and tax amounts by tax rate", () => {
    expect(
      invoiceBucketsFromItems([
        { tax_rate_bps: 1900, line_subtotal_cents: 10000, line_tax_cents: 1900, amount: 100 },
        { tax_rate_bps: 1900, line_subtotal_cents: 5000, amount: 50 },
        { tax_rate_bps: 700, line_subtotal_cents: 2000, amount: 20 },
      ]),
    ).toEqual([
      // 1900 aus der Position, 950 aus dem Satz (Position ohne line_tax_cents)
      { taxRateBps: 1900, netMinor: 15000, taxMinor: 2850 },
      { taxRateBps: 700, netMinor: 2000, taxMinor: 140 },
    ]);
  });
});

describe("taxRateBpsFromTotals", () => {
  it("derives whole-percent rates from core invoice totals", async () => {
    const { taxRateBpsFromTotals } = await import("@/lib/finance/datev/load-documents.server");
    expect(taxRateBpsFromTotals(10_000, 1_900)).toBe(1900);
    expect(taxRateBpsFromTotals(9_995, 1_899)).toBe(1900);
    expect(taxRateBpsFromTotals(5_000, 350)).toBe(700);
    expect(taxRateBpsFromTotals(5_000, 0)).toBe(0);
  });
});
