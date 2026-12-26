/**
 * SLM-05: Site→Location Resolver (keine Heuristik, explizite Zustände).
 */

import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  locationIdForSnapshotInput,
  resolveLocationIdFromSiteForTenant,
} from "../site-location-resolve";

function mockSitesQuery(row: unknown | null, queryError: { message: string } | null = null): SupabaseClient {
  const self = {
    select: () => self,
    eq: () => self,
    maybeSingle: async () => ({ data: row, error: queryError }),
  };
  return {
    schema: () => ({
      from: () => self,
    }),
  } as unknown as SupabaseClient;
}

describe("resolveLocationIdFromSiteForTenant", () => {
  it("A: Site mit location_id → resolved", async () => {
    const supabase = mockSitesQuery({
      id: "s1",
      tenant_id: "t1",
      location_id: "loc-aa",
    });
    const r = await resolveLocationIdFromSiteForTenant(supabase, { tenantId: "t1", siteId: "s1" });
    expect(r).toEqual({ status: "resolved", siteId: "s1", locationId: "loc-aa" });
    expect(locationIdForSnapshotInput(r)).toBe("loc-aa");
  });

  it("B: site_id fehlt → no_site_id, kein Snapshot-locationId", async () => {
    const supabase = mockSitesQuery(null);
    const r = await resolveLocationIdFromSiteForTenant(supabase, { tenantId: "t1", siteId: null });
    expect(r).toEqual({ status: "no_site_id" });
    expect(locationIdForSnapshotInput(r)).toBeUndefined();
  });

  it("B2: Site ohne location_id → site_without_location", async () => {
    const supabase = mockSitesQuery({
      id: "s1",
      tenant_id: "t1",
      location_id: null,
    });
    const r = await resolveLocationIdFromSiteForTenant(supabase, { tenantId: "t1", siteId: "s1" });
    expect(r).toEqual({ status: "site_without_location", siteId: "s1" });
    expect(locationIdForSnapshotInput(r)).toBeUndefined();
  });

  it("C: tenant_mismatch auf Site", async () => {
    const supabase = mockSitesQuery({
      id: "s1",
      tenant_id: "other-tenant",
      location_id: "loc-x",
    });
    const r = await resolveLocationIdFromSiteForTenant(supabase, { tenantId: "t1", siteId: "s1" });
    expect(r).toEqual({ status: "tenant_mismatch", siteId: "s1" });
  });

  it("site_not_found wenn Zeile fehlt", async () => {
    const supabase = mockSitesQuery(null);
    const r = await resolveLocationIdFromSiteForTenant(supabase, { tenantId: "t1", siteId: "missing" });
    expect(r).toEqual({ status: "site_not_found", siteId: "missing" });
  });
});

describe("SLM-05 D: Snapshot friert quote_pdf Bank trotz anderem locationId ein", () => {
  it("persistierter Snapshot gewinnt für quote_pdf", async () => {
    const { getSnapshotOrEffectiveContext } = await import("../snapshot");
    const snap = {
      version: 1 as const,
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
        id: "b1",
        accountHolder: "H",
        iban: "DE111",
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
        consumer: "quote_pdf" as const,
        mode: "snapshot" as const,
        createdAt: "2020-01-01T00:00:00.000Z",
        legalEntityIdBasis: null,
      },
    };
    const result = await getSnapshotOrEffectiveContext({
      tenantId: "t",
      consumer: "quote_pdf",
      legalEntityId: "le-other",
      locationId: "loc-other",
      persistedSnapshot: snap,
    });
    expect(result.source).toBe("snapshot");
    expect(result.snapshot?.bank.iban).toBe("DE111");
  });
});

describe("SLM-05 E: Finance-Sites-Action lädt keine Customer/Vendor-Banking-Pfade", () => {
  it("sites actions enthält keine Fremd-Domain-Banking-Imports", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const p = join(here, "../../../app/(main)/settings/modules/finance/sites/actions.ts");
    expect(existsSync(p)).toBe(true);
    const src = readFileSync(p, "utf8");
    expect(src).not.toMatch(/finance_customers|vendors|employees/i);
    expect(src).toContain("locations");
    expect(src).toContain("core");
  });
});
