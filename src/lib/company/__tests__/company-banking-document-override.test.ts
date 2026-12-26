/**
 * DBO-09: Per-document bank override – Snapshot-Priorität und API-Signatur.
 * - Persistierter Snapshot hat Vorrang vor bankAccountId (Live-Override wird ignoriert)
 * - buildCompanySnapshotForConsumer und getSnapshotOrEffectiveContext akzeptieren bankAccountId
 */

import { describe, it, expect } from "vitest";
import { getSnapshotOrEffectiveContext, buildCompanySnapshotForConsumer } from "../snapshot";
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

describe("DBO: getSnapshotOrEffectiveContext", () => {
  it("bei gültigem persistedSnapshot wird bankAccountId ignoriert – Snapshot friert Bank ein", async () => {
    const snap = minimalValidSnapshot("DE88888888888888888888");
    const result = await getSnapshotOrEffectiveContext({
      tenantId: "any-tenant",
      consumer: "invoice_pdf",
      persistedSnapshot: snap,
      bankAccountId: "would-override-if-live",
    });
    expect(result.source).toBe("snapshot");
    expect(result.snapshot?.bank.iban).toBe("DE88888888888888888888");
    expect(result.effectiveContext).toBeNull();
  });

  it("akzeptiert bankAccountId als optionalen Parameter", async () => {
    const snap = minimalValidSnapshot("DE11111111111111111111");
    const result = await getSnapshotOrEffectiveContext({
      tenantId: "t",
      consumer: "invoice_pdf",
      bankAccountId: null,
      persistedSnapshot: snap,
    });
    expect(result.snapshot?.bank.iban).toBe("DE11111111111111111111");
  });
});

describe("DBO: buildCompanySnapshotForConsumer Signatur", () => {
  it("buildCompanySnapshotForConsumer akzeptiert bankAccountId im Input", () => {
    type Input = Parameters<typeof buildCompanySnapshotForConsumer>[0];
    const input: Input = {
      tenantId: "t",
      consumer: "invoice_pdf",
      bankAccountId: "some-uuid",
    };
    expect(input.bankAccountId).toBe("some-uuid");
  });
});
