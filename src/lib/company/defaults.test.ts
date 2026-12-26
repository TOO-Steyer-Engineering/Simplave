/**
 * D10: Unit tests for Company Defaults
 * Tests pure functions and resolvable logic.
 */

import { describe, it, expect } from "vitest";
import {
  resolveCompanyVariable,
  type CompanyDefaultsResult,
  type CompanyDefaultsResolvable,
} from "./defaults";

function createMockDefaults(overrides?: Partial<CompanyDefaultsResult>): CompanyDefaultsResolvable {
  const base: CompanyDefaultsResolvable = {
    identity: {
      companyName: "Acme GmbH",
      displayName: "Acme",
      email: "info@acme.de",
      phone: "+49 123 456",
      website: "https://acme.de",
      defaultLocale: "de",
    },
    hq: {
      countryCode: "DE",
      postalCode: "10115",
      city: "Berlin",
      street: "Musterstraße",
      houseNo: "1",
      locationCode: "BER",
    },
    legalEntity: {
      id: "entity-1",
      name: "Acme GmbH",
      legalFormCode: "GmbH",
      legalFormOther: null,
      commercialRegister: "HRB",
      vatId: "DE123456789",
      taxNumber: "12/345/67890",
      eori: "DE1234567890123",
      businessId: null,
      otherTaxId: null,
    },
    bank: {
      id: null,
      accountHolder: "Acme GmbH",
      iban: "DE89370400440532013000",
      bic: "COBADEFFXXX",
      bankName: "Commerzbank",
      currencyCode: "EUR",
    },
    branding: {
      logoUrl: null,
      primaryColor: "#0ea5e9",
      secondaryColor: "#1e40af",
      accentColor: null,
      useLetterheadPdf: false,
      documentHeader: null,
      documentFooter: null,
    },
  };
  if (overrides) {
    return { ...base, ...overrides } as CompanyDefaultsResolvable;
  }
  return base;
}

describe("resolveCompanyVariable", () => {
  const defaults = createMockDefaults();

  it("resolves company.name", () => {
    expect(resolveCompanyVariable("company.name", defaults)).toBe("Acme GmbH");
  });

  it("resolves company.displayName", () => {
    expect(resolveCompanyVariable("company.displayName", defaults)).toBe("Acme");
  });

  it("resolves company.email", () => {
    expect(resolveCompanyVariable("company.email", defaults)).toBe("info@acme.de");
  });

  it("resolves company.hq.city", () => {
    expect(resolveCompanyVariable("company.hq.city", defaults)).toBe("Berlin");
  });

  it("resolves company.hq.postalCode", () => {
    expect(resolveCompanyVariable("company.hq.postalCode", defaults)).toBe("10115");
  });

  it("resolves company.legalEntity.vatId", () => {
    expect(resolveCompanyVariable("company.legalEntity.vatId", defaults)).toBe("DE123456789");
  });

  it("resolves company.legalEntity.taxNumber", () => {
    expect(resolveCompanyVariable("company.legalEntity.taxNumber", defaults)).toBe("12/345/67890");
  });

  it("resolves company.bank.iban", () => {
    expect(resolveCompanyVariable("company.bank.iban", defaults)).toBe("DE89370400440532013000");
  });

  it("resolves correspondent bank placeholders when set", () => {
    const withCorrespondent = createMockDefaults({
      bank: {
        ...createMockDefaults().bank,
        correspondent: {
          currencyCode: "EUR",
          bankName: "RAIFFEISEN ZENTRALBANK OESTERREICH AG",
          swift: "RZBAATWW",
          accountNumber: "000-00.000.000",
        },
      },
    });
    expect(resolveCompanyVariable("company.bank.correspondentBankName", withCorrespondent)).toBe(
      "RAIFFEISEN ZENTRALBANK OESTERREICH AG",
    );
    expect(resolveCompanyVariable("company.bank.correspondentSwift", withCorrespondent)).toBe("RZBAATWW");
    expect(resolveCompanyVariable("company.bank.correspondentAccount", withCorrespondent)).toBe(
      "000-00.000.000",
    );
    expect(resolveCompanyVariable("company.bank.correspondentCurrency", withCorrespondent)).toBe("EUR");
  });

  it("returns empty correspondent placeholders when null", () => {
    expect(resolveCompanyVariable("company.bank.correspondentBankName", defaults)).toBe("");
    expect(resolveCompanyVariable("company.bank.correspondentSwift", defaults)).toBe("");
    expect(resolveCompanyVariable("company.bank.correspondentAccount", defaults)).toBe("");
    expect(resolveCompanyVariable("company.bank.correspondentCurrency", defaults)).toBe("");
  });

  it("resolves company.branding.primaryColor", () => {
    expect(resolveCompanyVariable("company.branding.primaryColor", defaults)).toBe("#0ea5e9");
  });

  it("resolves company.branding.primary_color (legacy)", () => {
    expect(resolveCompanyVariable("company.branding.primary_color", defaults)).toBe("#0ea5e9");
  });

  it("returns empty for unknown company key", () => {
    expect(resolveCompanyVariable("company.unknown.field", defaults)).toBe("");
  });

  it("returns empty for non-company key", () => {
    expect(resolveCompanyVariable("other.module.key", defaults)).toBe("");
  });

  it("returns fallback when identity is empty", () => {
    const empty = createMockDefaults({
      identity: { companyName: null, displayName: null, email: null, phone: null, website: null, defaultLocale: null },
    });
    expect(resolveCompanyVariable("company.name", empty)).toBe("");
    expect(resolveCompanyVariable("company.displayName", empty)).toBe("");
  });

  it("returns default primaryColor when branding missing", () => {
    const noBranding = createMockDefaults({
      branding: { ...createMockDefaults().branding, primaryColor: null },
    });
    expect(resolveCompanyVariable("company.branding.primaryColor", noBranding)).toBe("#111827");
  });
});
