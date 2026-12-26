import { describe, expect, it } from "vitest";

import { suggestTaxRate, type SuggestableTaxRate } from "../suggest-tax-rate";
import { TAX_PROFILE_TEMPLATES, taxProfileTemplate } from "../tax-templates";

const de: SuggestableTaxRate[] = [
  { id: "s", rateBp: 1900, category: "S", isDefault: true },
  { id: "aa", rateBp: 700, category: "AA", isDefault: false },
  { id: "ae", rateBp: 0, category: "AE", isDefault: false },
  { id: "g", rateBp: 0, category: "G", isDefault: false },
];

function pick(customerCountry: string | null, customerVatId: string | null, seller = "DE", rates = de) {
  return suggestTaxRate({ sellerCountry: seller, customerCountry, customerVatId, rates });
}

describe("suggestTaxRate", () => {
  it("uses the standard rate for domestic customers", () => {
    expect(pick("DE", "DE123456789")).toMatchObject({ rate: { id: "s" }, reason: "domestic" });
  });

  it("suggests reverse charge for EU business customers with a VAT id", () => {
    expect(pick("AT", "ATU12345678")).toMatchObject({ rate: { id: "ae" }, reason: "eu_reverse_charge" });
  });

  it("keeps the standard rate for EU private customers", () => {
    expect(pick("FR", " ")).toMatchObject({ rate: { id: "s" }, reason: "eu_private" });
  });

  it("suggests export for customers outside the EU", () => {
    expect(pick("CH", "CHE-123.456.789")).toMatchObject({ rate: { id: "g" }, reason: "export" });
    expect(pick("KZ", null)).toMatchObject({ rate: { id: "g" }, reason: "export" });
  });

  it("treats any foreign customer as export for a seller outside the EU", () => {
    const kz: SuggestableTaxRate[] = [
      { id: "kz-s", rateBp: 1600, category: "S", isDefault: true },
      { id: "kz-g", rateBp: 0, category: "G", isDefault: false },
    ];
    expect(pick("KZ", null, "KZ", kz)).toMatchObject({ rate: { id: "kz-s" }, reason: "domestic" });
    expect(pick("DE", "DE1", "KZ", kz)).toMatchObject({ rate: { id: "kz-g" }, reason: "export" });
  });

  it("falls back to the standard rate without customer country or special rates", () => {
    expect(pick(null, null)).toMatchObject({ rate: { id: "s" }, reason: "no_customer_country" });
    const onlyStandard = [de[0]];
    expect(pick("AT", "ATU1", "DE", onlyStandard).rate?.id).toBe("s");
  });

  it("ignores inactive rates", () => {
    const rates = de.map((r) => (r.id === "ae" ? { ...r, isActive: false } : r));
    expect(pick("AT", "ATU1", "DE", rates).rate?.id).toBe("s");
  });
});

describe("tax templates", () => {
  it("has exactly one default rate per country and valid rates", () => {
    for (const template of TAX_PROFILE_TEMPLATES) {
      expect(template.rates.filter((r) => r.isDefault)).toHaveLength(1);
      for (const rate of template.rates) {
        expect(rate.rateBp).toBeGreaterThanOrEqual(0);
        expect(rate.rateBp).toBeLessThanOrEqual(10_000);
      }
      expect(template.smallBusinessNote.length).toBeGreaterThan(5);
    }
  });

  it("covers DACH, the UI language countries and Kazakhstan with current standard rates", () => {
    const standard = (code: string) => taxProfileTemplate(code)?.rates.find((r) => r.isDefault)?.rateBp;
    expect(standard("DE")).toBe(1900);
    expect(standard("AT")).toBe(2000);
    expect(standard("CH")).toBe(810);
    expect(standard("KZ")).toBe(1600);
    expect(standard("RU")).toBe(2200);
    for (const code of ["FR", "IT", "ES", "NL", "PL", "GB"]) expect(standard(code)).toBeGreaterThan(0);
  });
});
