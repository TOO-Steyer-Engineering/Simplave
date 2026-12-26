/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  listPartyCustomFieldTemplateKeys,
  listPartyTemplatePlaceholderKeys,
  resolvePartyTemplateVariable,
} from "../party-custom-fields";
import type { PartyTaxIdSlotOverride } from "../party-tax-id-profile";

describe("listPartyTemplatePlaceholderKeys", () => {
  it("includes tax.vat from DE/SK/KZ catalog union and keeps legacy keys", () => {
    const keys = listPartyTemplatePlaceholderKeys("customer", {
      fields: [{ id: "1", label: "Leitweg-ID", value: "x" }],
      schemaFieldKeys: ["credit_limit_note"],
    });
    expect(keys).toContain("customer.tax.vat");
    expect(keys).toContain("customer.tax.tax_number");
    expect(keys).toContain("customer.tax.business_id");
    expect(keys).toContain("customer.vatId");
    expect(keys).toContain("customer.taxNumber");
    expect(keys).toContain("customer.custom.credit_limit_note");
    expect(keys).toContain("customer.custom.leitweg_id");

    const vendorKeys = listPartyCustomFieldTemplateKeys("vendor", []);
    expect(vendorKeys).toContain("vendor.tax.vat");
  });
});

describe("resolvePartyTemplateVariable tax", () => {
  it("supports tax.vat and legacy vatId", () => {
    const ctx = {
      name: "Acme",
      vatId: "LEGACY",
      taxNumber: null as string | null,
      taxDomicileCountryCode: "DE",
      taxId1: "DE1",
      taxId2: "T2",
      taxId3: null as string | null,
      taxId4: null as string | null,
      taxOverrides: [] as PartyTaxIdSlotOverride[],
    };
    expect(resolvePartyTemplateVariable("customer", "customer.tax.vat", ctx)).toBe("DE1");
    expect(resolvePartyTemplateVariable("customer", "customer.vatId", ctx)).toBe("DE1");
  });

  it("prefers semantic tax_number then taxId2 then legacy", () => {
    const withSlots = {
      taxNumber: "LEGACY-TAX",
      taxDomicileCountryCode: "DE",
      taxId1: "DE1",
      taxId2: "SLOT2",
      taxId3: null as string | null,
      taxId4: null as string | null,
      taxOverrides: [] as PartyTaxIdSlotOverride[],
    };
    expect(
      resolvePartyTemplateVariable("customer", "customer.tax.tax_number", withSlots),
    ).toBe("SLOT2");
    expect(resolvePartyTemplateVariable("customer", "customer.taxNumber", withSlots)).toBe(
      "SLOT2",
    );

    const legacyOnly = {
      taxNumber: "LEGACY-TAX",
      vatId: "LEGACY-VAT",
    };
    expect(resolvePartyTemplateVariable("customer", "customer.taxNumber", legacyOnly)).toBe(
      "LEGACY-TAX",
    );
    expect(resolvePartyTemplateVariable("customer", "customer.vatId", legacyOnly)).toBe(
      "LEGACY-VAT",
    );
  });

  it("resolves SK tax.vat from slot3", () => {
    const ctx = {
      taxDomicileCountryCode: "SK",
      taxId1: "ICO",
      taxId2: "DIC",
      taxId3: "SK-VAT",
      taxId4: null as string | null,
      taxOverrides: [] as PartyTaxIdSlotOverride[],
      vatId: "LEGACY",
    };
    expect(resolvePartyTemplateVariable("vendor", "vendor.tax.vat", ctx)).toBe("SK-VAT");
    expect(resolvePartyTemplateVariable("vendor", "vendor.vatId", ctx)).toBe("SK-VAT");
  });
});
