/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { getSystemTaxIdProfile, listCatalogTaxSemanticKeys } from "../party-tax-id-catalog";

describe("getSystemTaxIdProfile", () => {
  it("maps DE to vat + tax_number", () => {
    const p = getSystemTaxIdProfile("DE");
    expect(p.slots.map((s) => s.semanticKey)).toEqual(["vat", "tax_number"]);
    expect(p.slots[0]?.slot).toBe(1);
  });

  it("maps SK to business_id, tax_number, vat", () => {
    expect(getSystemTaxIdProfile("sk").slots.map((s) => s.semanticKey)).toEqual([
      "business_id",
      "tax_number",
      "vat",
    ]);
  });

  it("maps KZ to business_id first", () => {
    expect(getSystemTaxIdProfile("KZ").slots[0]?.semanticKey).toBe("business_id");
  });

  it("falls back for empty/unknown", () => {
    const empty = getSystemTaxIdProfile("");
    const unknown = getSystemTaxIdProfile("XX");
    expect(empty.slots).toHaveLength(2);
    expect(empty.slots.map((s) => s.semanticKey)).toEqual(["tax_id_1", "tax_id_2"]);
    expect(unknown.slots.map((s) => s.semanticKey)).toEqual(["tax_id_1", "tax_id_2"]);
  });
});

describe("listCatalogTaxSemanticKeys", () => {
  it("returns DE/SK/KZ union without generic tax_id_N", () => {
    expect(listCatalogTaxSemanticKeys()).toEqual(["business_id", "tax_number", "vat"]);
  });
});
