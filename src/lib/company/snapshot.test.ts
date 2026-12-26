/**
 * D18: Snapshot Tests
 * Tests pure functions: validateCompanySnapshot.
 */

import { describe, it, expect } from "vitest";
import { validateCompanySnapshot } from "./snapshot";

const VALID_SNAPSHOT = {
  version: 1,
  identity: { companyName: "Test GmbH", displayName: null, email: null, phone: null, website: null, defaultLocale: "de" },
  hq: { countryCode: "DE", postalCode: "10115", city: "Berlin", street: "Musterstr.", houseNo: "1", locationCode: null },
  legalEntity: { id: "le-1", name: "Test GmbH", legalFormCode: "GmbH", legalFormOther: null, commercialRegister: "HRB 12345", vatId: "DE123456789", taxNumber: null, eori: null, businessId: null, otherTaxId: null },
  taxes: { vatId: "DE123456789", taxNumber: null, commercialRegister: "HRB 12345", eori: null, businessId: null, otherTaxId: null },
  bank: { id: null, accountHolder: "Test GmbH", iban: "DE89370400440532013000", bic: "COBADEFFXXX", bankName: "Commerzbank", currencyCode: "EUR" },
  branding: { logoUrl: null, primaryColor: "#000000", secondaryColor: null, accentColor: null, useLetterheadPdf: false, documentHeader: null, documentFooter: null },
  renderMeta: { consumer: "invoice_pdf", mode: "live", createdAt: "2026-03-08T12:00:00.000Z", legalEntityIdBasis: "le-1" },
};

describe("validateCompanySnapshot", () => {
  it("returns valid for a complete snapshot", () => {
    const result = validateCompanySnapshot(VALID_SNAPSHOT);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("returns invalid for null", () => {
    const result = validateCompanySnapshot(null);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Snapshot is not an object.");
  });

  it("returns invalid for wrong version", () => {
    const result = validateCompanySnapshot({ ...VALID_SNAPSHOT, version: 99 });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Unknown snapshot version.");
  });

  it("returns invalid for missing identity", () => {
    const { identity, ...rest } = VALID_SNAPSHOT;
    const result = validateCompanySnapshot(rest);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing identity block.");
  });

  it("returns invalid for missing hq", () => {
    const { hq, ...rest } = VALID_SNAPSHOT;
    const result = validateCompanySnapshot(rest);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing hq block.");
  });

  it("returns invalid for missing legalEntity", () => {
    const { legalEntity, ...rest } = VALID_SNAPSHOT;
    const result = validateCompanySnapshot(rest);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing legalEntity block.");
  });

  it("returns invalid for missing bank", () => {
    const { bank, ...rest } = VALID_SNAPSHOT;
    const result = validateCompanySnapshot(rest);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing bank block.");
  });

  it("returns invalid for missing renderMeta", () => {
    const { renderMeta, ...rest } = VALID_SNAPSHOT;
    const result = validateCompanySnapshot(rest);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing renderMeta block.");
  });

  it("returns invalid for non-object", () => {
    const result = validateCompanySnapshot("not an object");
    expect(result.valid).toBe(false);
  });
});
