import { describe, expect, it } from "vitest";

import {
  getCountryLegalEntityProfile,
  legalFormsForCountry,
  resolveDefaultLegalFormCode,
  resolveLegalFormLabel,
  type LegalFormCatalogItem,
} from "@/lib/i18n/country-legal-entity-profile";

const CATALOG: LegalFormCatalogItem[] = [
  { country_code: "DE", code: "GMBH", label_i18n: { de: "GmbH" } },
  { country_code: "KZ", code: "TOO", label_i18n: { ru: "ТОО" } },
  { country_code: "KZ", code: "AO", label_i18n: { ru: "АО" } },
];

const t = (key: string) => {
  const map: Record<string, string> = {
    "firstRun.legalForms.KZ.TOO": "ТОО (Товарищество с ограниченной ответственностью)",
    "firstRun.legalForms.KZ.AO": "АО (Акционерное общество)",
  };
  return map[key] ?? key;
};

describe("country-legal-entity-profile", () => {
  it("maps Kazakhstan to BIN only", () => {
    const profile = getCountryLegalEntityProfile("KZ");
    expect(profile.taxFields.map((f) => f.key)).toEqual(["business_id"]);
    expect(profile.taxFields[0]?.labelKey).toBe("firstRun.countryTax.KZ.bin");
    expect(profile.defaultLegalFormCode).toBe("TOO");
  });

  it("maps Germany to VAT and tax number", () => {
    const profile = getCountryLegalEntityProfile("DE");
    expect(profile.taxFields.map((f) => f.key)).toEqual(["vat_id", "tax_no"]);
  });

  it("defaults Kazakhstan legal form to TOO", () => {
    expect(resolveDefaultLegalFormCode("KZ", CATALOG)).toBe("TOO");
  });

  it("filters catalog by country", () => {
    expect(legalFormsForCountry(CATALOG, "KZ").map((f) => f.code)).toEqual(["TOO", "AO"]);
  });

  it("falls back to i18n legal form labels", () => {
    expect(resolveLegalFormLabel(CATALOG[1]!, "ru-RU", t)).toContain("ТОО");
    expect(resolveLegalFormLabel({ country_code: "KZ", code: "AO", label_i18n: {} }, "ru-RU", t)).toContain(
      "АО",
    );
  });
});
