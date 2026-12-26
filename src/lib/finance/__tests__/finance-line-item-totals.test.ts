import { describe, expect, it } from "vitest";
import {
  headerNetMatchesLines,
  invoiceLinesAreEditable,
  lineNetMinor,
  lineTaxMinor,
  offerLinesAreEditable,
  orderLinesAreEditable,
  sumDocumentLineTotals,
} from "../finance-line-item-totals";

describe("finance-line-item-totals", () => {
  it("computes net from quantity × unit price (minor)", () => {
    expect(lineNetMinor({ quantity: 2, unitPriceMinor: 10_000 })).toBe(20_000);
    expect(lineNetMinor({ quantity: 1.5, unitPriceMinor: 10_000 })).toBe(15_000);
  });

  it("defaults tax to 0 and never applies a hidden 19 %", () => {
    expect(lineTaxMinor({ quantity: 1, unitPriceMinor: 10_000 })).toBe(0);
    expect(lineTaxMinor({ quantity: 1, unitPriceMinor: 10_000, taxRateBps: null })).toBe(0);
    expect(lineTaxMinor({ quantity: 1, unitPriceMinor: 10_000, taxRateBps: 0 })).toBe(0);
  });

  it("applies explicit tax_rate_bps only", () => {
    expect(lineTaxMinor({ quantity: 1, unitPriceMinor: 10_000, taxRateBps: 1900 })).toBe(1_900);
  });

  it("sums document totals", () => {
    const totals = sumDocumentLineTotals([
      { quantity: 1, unitPriceMinor: 10_000, taxRateBps: 0 },
      { quantity: 2, unitPriceMinor: 5_000, taxRateBps: 0 },
    ]);
    expect(totals).toEqual({ netMinor: 20_000, taxMinor: 0, grossMinor: 20_000 });
  });

  it("detects header/line mismatch", () => {
    const lines = [{ quantity: 1, unitPriceMinor: 100 }];
    expect(headerNetMatchesLines(100, lines)).toBe(true);
    expect(headerNetMatchesLines(27_695_00, lines)).toBe(false);
    expect(headerNetMatchesLines(27_695_00, [])).toBe(false);
  });

  it("gates editing by draft-like status", () => {
    expect(offerLinesAreEditable("draft")).toBe(true);
    expect(offerLinesAreEditable("request")).toBe(true);
    expect(offerLinesAreEditable("sent")).toBe(false);
    expect(invoiceLinesAreEditable("draft")).toBe(true);
    expect(invoiceLinesAreEditable("sent")).toBe(false);
    expect(orderLinesAreEditable("open")).toBe(true);
    expect(orderLinesAreEditable("completed")).toBe(false);
    expect(orderLinesAreEditable("cancelled")).toBe(false);
  });
});

