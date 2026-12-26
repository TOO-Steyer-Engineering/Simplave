/**
 * CB-05: Resolver-Fallback-Reihenfolge (deterministisch, ohne Netzwerk).
 */

import { describe, it, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  resolveBestCompanyBankAccountForContext,
  toCompanyBankResolutionResult,
  mapRowToCompanyBankAccount,
  resolveCompanyBankAccountScope,
} from "../company-banking";
import {
  COMPANY_BANK_NOT_FOUND_CODE,
  COMPANY_BANK_RESOLUTION_PRIORITY_ORDER,
  getCompanyBankSelectionSourceLabel,
} from "../company-bank-account-types";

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

/** Jeder Aufruf von maybeSingle() verbraucht die nächste Antwort (Reihenfolge wie im Resolver). */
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

describe("resolveBestCompanyBankAccountForContext", () => {
  it("dokumentiert die dokumentierte Prioritätsreihenfolge", () => {
    expect(COMPANY_BANK_RESOLUTION_PRIORITY_ORDER.length).toBe(4);
    expect(COMPANY_BANK_RESOLUTION_PRIORITY_ORDER[0]).toContain("explicit");
  });

  it("Fall 1: explicit bank_account_id gewinnt immer (kein weiterer DB-Zugriff nötig)", async () => {
    const explicit = baseRow({ id: "explicit-id", iban: "DE111" });
    const supabase = createSequentialSupabase([{ data: explicit }]);
    const res = await resolveBestCompanyBankAccountForContext(supabase, {
      tenantId: "ten-1",
      explicitBankAccountId: "explicit-id",
      legalEntityId: "le-ignored",
      locationId: "loc-ignored",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.account.id).toBe("explicit-id");
      expect(res.sourceLevel).toBe("explicit");
    }
  });

  it("Fall 2: ohne explicit — location-spezifisches Primärkonto", async () => {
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
      expect(res.account.id).toBe("loc-acc");
    }
  });

  it("Fall 3: ohne location-Treffer — legal-entity Primärkonto", async () => {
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
      locationId: "loc-x",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.sourceLevel).toBe("legal_entity_primary");
    }
  });

  it("Fall 4: company-weites Primärkonto", async () => {
    const coRow = baseRow({
      id: "co-acc",
      is_primary_company: true,
      iban: "DE444",
    });
    const supabase = createSequentialSupabase([{ data: null }, { data: null }, { data: coRow }]);
    const res = await resolveBestCompanyBankAccountForContext(supabase, {
      tenantId: "ten-1",
      legalEntityId: "le-1",
      locationId: "loc-x",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.sourceLevel).toBe("company_primary");
    }
  });

  it("Fall 5: nichts auflösbar — COMPANY_BANK_NOT_FOUND", async () => {
    const supabase = createSequentialSupabase([{ data: null }, { data: null }, { data: null }]);
    const res = await resolveBestCompanyBankAccountForContext(supabase, {
      tenantId: "ten-1",
      legalEntityId: "le-1",
      locationId: "loc-x",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe(COMPANY_BANK_NOT_FOUND_CODE);
      expect(res.sourceLevel).toBe("missing");
    }
  });

  it("explizite ID mit inaktivem Konto schlägt fehl (kein stiller Fallback)", async () => {
    const inactive = baseRow({ id: "x", is_active: false });
    const supabase = createSequentialSupabase([{ data: inactive }]);
    const res = await resolveBestCompanyBankAccountForContext(supabase, {
      tenantId: "ten-1",
      explicitBankAccountId: "x",
    });
    expect(res.ok).toBe(false);
  });
});

describe("resolveCompanyBankAccountScope", () => {
  it("ordnet location vor legal_entity und company", () => {
    expect(resolveCompanyBankAccountScope({ legal_entity_id: "le", location_id: "loc" })).toBe("location");
    expect(resolveCompanyBankAccountScope({ legal_entity_id: "le", location_id: null })).toBe("legal_entity");
    expect(resolveCompanyBankAccountScope({ legal_entity_id: null, location_id: null })).toBe("company");
  });
});

describe("toCompanyBankResolutionResult (TDS-01)", () => {
  it("converts account and sourceLevel to CompanyBankResolutionResult", async () => {
    const row = baseRow({ id: "acc-1", iban: "DE89370400440532013000", legal_entity_id: "le-1", location_id: null });
    const supabase = createSequentialSupabase([{ data: row }]);
    const res = await resolveBestCompanyBankAccountForContext(supabase, {
      tenantId: "ten-1",
      explicitBankAccountId: "acc-1",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      const resolution = toCompanyBankResolutionResult(res.account, res.sourceLevel);
      expect(resolution.accountId).toBe("acc-1");
      expect(resolution.accountLabel).toBe("A");
      expect(resolution.iban).toBe("DE89370400440532013000");
      expect(resolution.selectionSourceLevel).toBe("explicit");
      expect(resolution.legalEntityId).toBe("le-1");
      expect(resolution.locationId).toBe(null);
      expect(typeof resolution.isPrimary).toBe("boolean");
      expect(resolution.isActive).toBe(true);
    }
  });
});

describe("getCompanyBankSelectionSourceLabel (TDS-01)", () => {
  it("returns i18n key for each source level", () => {
    expect(getCompanyBankSelectionSourceLabel("explicit")).toBe("company.bank.source.explicit");
    expect(getCompanyBankSelectionSourceLabel("location_primary")).toBe("company.bank.source.location");
    expect(getCompanyBankSelectionSourceLabel("legal_entity_primary")).toBe("company.bank.source.legalEntity");
    expect(getCompanyBankSelectionSourceLabel("company_primary")).toBe("company.bank.source.company");
    expect(getCompanyBankSelectionSourceLabel("missing")).toBe("company.bank.source.missing");
  });
});
