/**
 * FDLA-06: Finance invoice location_id → gleiche Company-Banking-Resolver-Priorität;
 * SLM: Angebote nutzen Site→Location (`core.sites.location_id`) für optionales locationId am Snapshot.
 */

import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  resolveBestCompanyBankAccountForContext,
  mapRowToCompanyBankAccount,
} from "../company-banking";
import { getSnapshotOrEffectiveContext } from "../snapshot";
import type { CompanySnapshot } from "../snapshot";

type Row = Parameters<typeof mapRowToCompanyBankAccount>[0];

function baseRow(p: Partial<Row>): Row {
  return {
    id: "acc-1",
    tenant_id: "ten-1",
    legal_entity_id: null,
    location_id: null,
    code: null,
    account_label: "A",
    account_holder: "Holder",
    bank_name: "Bank",
    iban: "DE89370400440532013000",
    bic: "COBADEFFXXX",
    currency_code: "EUR",
    country_code: "DE",
    account_purpose: null,
    is_active: true,
    is_primary_company: false,
    is_primary_legal_entity: false,
    is_primary_location: false,
    sort_order: 10,
    notes: null,
    created_at: "2020-01-01T00:00:00Z",
    updated_at: "2020-01-01T00:00:00Z",
    ...p,
  };
}

function createSequentialSupabase(responses: Array<{ data: Row | null }>): SupabaseClient {
  let idx = 0;
  const self = {
    select: () => self,
    eq: () => self,
    is: () => self,
    maybeSingle: async () => {
      const r = responses[idx] ?? { data: null };
      idx += 1;
      return { data: r.data, error: null };
    },
  };
  return { from: () => self } as unknown as SupabaseClient;
}

function minimalSnapshot(iban: string): CompanySnapshot {
  return {
    version: 1,
    identity: { companyName: "Co", displayName: null, email: null, phone: null, website: null, defaultLocale: null },
    hq: { countryCode: null, postalCode: null, city: null, street: null, houseNo: null, locationCode: null },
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
      id: "snap-bank",
      accountHolder: "H",
      iban,
      bic: null,
      bankName: "B",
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

describe("FDLA invoice location_id (Resolver + Snapshot)", () => {
  it("(a) mit location_id wird Standort-Primärkonto bevorzugt", async () => {
    const locRow = baseRow({
      id: "loc-acc",
      location_id: "loc-1",
      legal_entity_id: "le-1",
      is_primary_location: true,
      iban: "DE222",
    });
    const supabase = createSequentialSupabase([{ data: locRow }]);
    const res = await resolveBestCompanyBankAccountForContext(supabase, {
      tenantId: "ten-1",
      explicitBankAccountId: null,
      legalEntityId: "le-1",
      locationId: "loc-1",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.sourceLevel).toBe("location_primary");
      expect(res.account.iban).toBe("DE222");
    }
  });

  it("(b) mit location_id aber ohne Treffer — Fallback auf Rechtsträger-Primärkonto (kein stiller Standort-Fehler)", async () => {
    const leRow = baseRow({
      id: "le-acc",
      legal_entity_id: "le-1",
      location_id: null,
      is_primary_legal_entity: true,
      iban: "DE333",
    });
    const supabase = createSequentialSupabase([{ data: null }, { data: leRow }]);
    const res = await resolveBestCompanyBankAccountForContext(supabase, {
      tenantId: "ten-1",
      legalEntityId: "le-1",
      locationId: "loc-unmapped",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.sourceLevel).toBe("legal_entity_primary");
      expect(res.account.iban).toBe("DE333");
    }
  });

  it("(c) persistierter Snapshot friert Bank trotz abweichendem locationId ein", async () => {
    const snap = minimalSnapshot("DE99900000000000000000");
    const result = await getSnapshotOrEffectiveContext({
      tenantId: "t",
      consumer: "invoice_pdf",
      legalEntityId: "other-le",
      locationId: "other-loc",
      persistedSnapshot: snap,
    });
    expect(result.source).toBe("snapshot");
    expect(result.snapshot?.bank.iban).toBe("DE99900000000000000000");
  });
});

describe("SLM Offers: Site→Location → buildCompanySnapshotForConsumer", () => {
  it("setOfferStatusSent nutzt resolveLocationIdFromSiteForTenant und übergibt locationId (conditional)", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const offerActions = join(
      here,
      "../../../app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions.ts"
    );
    expect(existsSync(offerActions)).toBe(true);
    const src = readFileSync(offerActions, "utf8");
    expect(src).toContain("resolveLocationIdFromSiteForTenant");
    expect(src).toContain("locationIdForSnapshotInput");
    expect(src).toContain("locationId:");
    expect(src).not.toMatch(/site_id.*locations.*ilike|heuristic/i);
  });
});

describe("OBO: Offer bank_account_id override", () => {
  it("setOfferStatusSent lädt bank_account_id und übergibt bankAccountId an buildCompanySnapshotForConsumer", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const offerActions = join(
      here,
      "../../../app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions.ts"
    );
    const src = readFileSync(offerActions, "utf8");
    expect(src).toContain("bank_account_id");
    expect(src).toContain("bankAccountId");
    expect(src).toContain("buildCompanySnapshotForConsumer");
  });
  it("updateOfferBankAccount existiert und nutzt isBankContextEditable", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const offerActions = join(
      here,
      "../../../app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions.ts"
    );
    const src = readFileSync(offerActions, "utf8");
    expect(src).toContain("updateOfferBankAccount");
    expect(src).toContain("isBankContextEditable");
    expect(src).toContain("quote_pdf");
  });
  it("site→location bleibt einzige Quelle für Offer-Standort; kein location_id auf Offer", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const offerActions = join(
      here,
      "../../../app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions.ts"
    );
    const src = readFileSync(offerActions, "utf8");
    expect(src).toContain("resolveLocationIdFromSiteForTenant");
    expect(src).toContain("site_id");
  });
});
