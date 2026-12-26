/**
 * Snapshot / Template-Kette: persistierter Snapshot friert Bank ein; kein stiller Live-Resolver.
 */

import { describe, it, expect } from "vitest";
import { getSnapshotOrEffectiveContext, validateCompanySnapshot } from "../snapshot";
import type { CompanySnapshot } from "../snapshot";

function minimalValidSnapshot(iban: string): CompanySnapshot {
  return {
    version: 1,
    identity: {
      companyName: "Co",
      displayName: null,
      email: null,
      phone: null,
      website: null,
      defaultLocale: null,
    },
    hq: {
      countryCode: null,
      postalCode: null,
      city: null,
      street: null,
      houseNo: null,
      locationCode: null,
    },
    legalEntity: {
      id: null,
      name: null,
      legalFormCode: null,
      legalFormOther: null,
      commercialRegister: null,
      vatId: null,
      taxNumber: null,
      eori: null,
      businessId: null,
      otherTaxId: null,
    },
    taxes: {
      vatId: null,
      taxNumber: null,
      commercialRegister: null,
      eori: null,
      businessId: null,
      otherTaxId: null,
    },
    bank: {
      id: "bank-snap",
      accountHolder: "Snap Holder",
      iban,
      bic: null,
      bankName: "Snap Bank",
      currencyCode: "EUR",
      accountLabel: null,
      scope: "company",
      countryCode: null,
      accountPurpose: null,
      selectionSourceLevel: "company_primary",
    },
    branding: {
      logoUrl: null,
      primaryColor: null,
      secondaryColor: null,
      accentColor: null,
      useLetterheadPdf: false,
      documentHeader: null,
      documentFooter: null,
    },
    renderMeta: {
      consumer: "invoice_pdf",
      mode: "snapshot",
      createdAt: "2020-01-01T00:00:00.000Z",
      legalEntityIdBasis: null,
    },
  };
}

describe("validateCompanySnapshot + getSnapshotOrEffectiveContext", () => {
  it("validiert minimales Snapshot-Objekt", () => {
    const snap = minimalValidSnapshot("DE11100000000000000000");
    const v = validateCompanySnapshot(snap);
    expect(v.valid).toBe(true);
  });

  it("bei gültigem persistedSnapshot wird Live-Context nicht geladen und Bank bleibt eingefroren", async () => {
    const snap = minimalValidSnapshot("DE99999999999999999999");
    const result = await getSnapshotOrEffectiveContext({
      tenantId: "any-tenant",
      consumer: "invoice_pdf",
      legalEntityId: "would-differ-in-live",
      locationId: "would-differ-in-live",
      persistedSnapshot: snap,
    });
    expect(result.source).toBe("snapshot");
    expect(result.snapshot?.bank.iban).toBe("DE99999999999999999999");
    expect(result.effectiveContext).toBeNull();
    expect(result.warnings).toEqual([]);
  });
});
