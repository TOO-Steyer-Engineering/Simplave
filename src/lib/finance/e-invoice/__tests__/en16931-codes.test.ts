import { describe, expect, it } from "vitest";
import {
  DEFAULT_TAX_CATEGORY_CODE,
  DEFAULT_UNIT_CODE,
  percentFromTaxRateBps,
  resolveTaxCategoryCode,
  resolveUnitCode,
} from "../en16931-codes";

describe("EN16931 line codes", () => {
  it("defaults unit code to UNECE Rec 20 C62 (one)", () => {
    expect(DEFAULT_UNIT_CODE).toBe("C62");
    expect(resolveUnitCode(null)).toBe("C62");
    expect(resolveUnitCode("  ")).toBe("C62");
    expect(resolveUnitCode("HUR")).toBe("HUR");
  });

  it("defaults tax category to S and maps zero-rated lines to Z", () => {
    expect(DEFAULT_TAX_CATEGORY_CODE).toBe("S");
    expect(resolveTaxCategoryCode({ taxRateBps: 1900 })).toBe("S");
    expect(resolveTaxCategoryCode({ taxRateBps: 0 })).toBe("Z");
    expect(resolveTaxCategoryCode({ taxRateBps: 0, explicit: "E" })).toBe("E");
    expect(resolveTaxCategoryCode({ taxRateBps: 1900, explicit: "  ae " })).toBe("AE");
  });

  it("formats VAT percent from basis points", () => {
    expect(percentFromTaxRateBps(1900)).toBe("19.00");
    expect(percentFromTaxRateBps(0)).toBe("0.00");
    expect(percentFromTaxRateBps(700)).toBe("7.00");
  });
});
