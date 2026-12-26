import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { pickLineTax } from "../document-line-tax.server";
import type { DocumentTaxContext } from "../tax-profiles.server";

const ctx: DocumentTaxContext = {
  profileId: "p-de",
  countryCode: "DE",
  smallBusiness: false,
  smallBusinessNote: "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.",
  rates: [
    { id: "s", label: "Regelsatz 19 %", rateBp: 1900, category: "S", isDefault: true, invoiceNote: null },
    { id: "aa", label: "Ermäßigt 7 %", rateBp: 700, category: "AA", isDefault: false, invoiceNote: null },
    { id: "ae", label: "Reverse Charge", rateBp: 0, category: "AE", isDefault: false, invoiceNote: "Steuerschuldnerschaft des Leistungsempfängers." },
  ],
  suggestedRateId: "s",
  suggestionReason: "domestic",
};

describe("pickLineTax", () => {
  it("uses the suggested rate when none is chosen", () => {
    expect(pickLineTax(ctx, undefined, 80_000)).toEqual({
      ok: true,
      fields: { tax_rate_id: "s", tax_rate_bps: 1900, tax_category_code: "S", tax_minor: 15_200 },
    });
  });

  it("uses the chosen rate and rounds the tax per line", () => {
    expect(pickLineTax(ctx, "aa", 20_005)).toMatchObject({ ok: true, fields: { tax_rate_bps: 700, tax_minor: 1_400 } });
  });

  it("rejects rates outside the company profile", () => {
    expect(pickLineTax(ctx, "foreign-rate", 1_000)).toEqual({ ok: false, error: "tax_rate_invalid" });
  });

  it("maps an AI rate in basis points to the matching profile rate", () => {
    expect(pickLineTax(ctx, undefined, 10_000, 700)).toMatchObject({ ok: true, fields: { tax_rate_id: "aa", tax_minor: 700 } });
  });

  it("charges no VAT for small businesses", () => {
    expect(pickLineTax({ ...ctx, smallBusiness: true }, "s", 10_000)).toEqual({
      ok: true,
      fields: { tax_rate_id: null, tax_rate_bps: 0, tax_category_code: "E", tax_minor: 0 },
    });
  });

  it("stays at 0 % without a tax profile", () => {
    expect(pickLineTax({ ...ctx, profileId: null, rates: [], suggestedRateId: null }, undefined, 10_000)).toMatchObject({
      ok: true,
      fields: { tax_rate_id: null, tax_rate_bps: 0, tax_minor: 0 },
    });
  });
});
