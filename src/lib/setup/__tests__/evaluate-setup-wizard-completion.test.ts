import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTO_EVALUATED_BLOCK_IDS } from "@/lib/setup-wizard-registry";
import { evaluateSetupWizardCompletion } from "../evaluate-setup-wizard-completion.server";

type MockDbState = {
  tenant?: { name?: string } | null;
  hq?: { country?: string } | null;
  legalEntityCount?: number;
  bankAccountCount?: number;
  nonHqLocationCount?: number;
  settings?: { documents_module_enabled?: boolean } | null;
};

function thenable<T>(value: T) {
  return {
    then(onFulfilled?: (v: T) => unknown, onRejected?: (e: unknown) => unknown) {
      return Promise.resolve(value).then(onFulfilled, onRejected);
    },
  };
}

function chainableMaybeSingle(data: unknown) {
  const self: Record<string, unknown> = {};
  const ret = () => self;
  self.select = ret;
  self.eq = ret;
  self.neq = ret;
  self.limit = ret;
  self.maybeSingle = async () => ({ data, error: null });
  return self;
}

function chainableCount(count: number) {
  const self: Record<string, unknown> = {};
  const ret = () => self;
  self.select = ret;
  self.eq = ret;
  self.neq = ret;
  self.limit = ret;
  Object.assign(self, thenable({ count, data: null, error: null }));
  return self;
}

function mockSupabase(state: MockDbState): SupabaseClient {
  return {
    from: (table: string) => {
      if (table === "tenants") {
        return chainableMaybeSingle(state.tenant ?? null);
      }
      if (table === "locations") {
        return {
          select: (_cols: string, opts?: { count?: string; head?: boolean }) => {
            if (opts?.count === "exact" && opts?.head) {
              return chainableCount(state.nonHqLocationCount ?? 0);
            }
            return chainableMaybeSingle(state.hq ?? null);
          },
        };
      }
      if (table === "hr_core_legal_entities") {
        return chainableCount(state.legalEntityCount ?? 0);
      }
      if (table === "company_bank_accounts") {
        return chainableCount(state.bankAccountCount ?? 0);
      }
      if (table === "tenant_settings") {
        return chainableMaybeSingle(state.settings ?? null);
      }
      return chainableMaybeSingle(null);
    },
  } as unknown as SupabaseClient;
}

function emptyBlocks(): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const blockId of AUTO_EVALUATED_BLOCK_IDS) {
    result[blockId] = false;
  }
  return result;
}

describe("evaluateSetupWizardCompletion", () => {
  it("setzt alle auto-blöcke auf false wenn daten fehlen", async () => {
    const result = await evaluateSetupWizardCompletion(mockSupabase({}), "tenant-1");
    expect(result).toEqual(emptyBlocks());
  });

  it("company_core_identity true wenn tenant-name und hq mit land", async () => {
    const result = await evaluateSetupWizardCompletion(
      mockSupabase({
        tenant: { name: "Nordbau Demo" },
        hq: { country: "DE" },
      }),
      "tenant-1",
    );
    expect(result.company_core_identity).toBe(true);
    expect(result.legal_entity_identity).toBe(false);
  });

  it("legal_entity_identity true wenn mindestens eine legal entity", async () => {
    const result = await evaluateSetupWizardCompletion(
      mockSupabase({ legalEntityCount: 2 }),
      "tenant-1",
    );
    expect(result.legal_entity_identity).toBe(true);
  });

  it("bank_accounts true wenn aktives company_bank_accounts", async () => {
    const result = await evaluateSetupWizardCompletion(
      mockSupabase({ bankAccountCount: 1 }),
      "tenant-1",
    );
    expect(result.bank_accounts).toBe(true);
  });

  it("company_addresses_locations true wenn location mit type != hq", async () => {
    const result = await evaluateSetupWizardCompletion(
      mockSupabase({ nonHqLocationCount: 1 }),
      "tenant-1",
    );
    expect(result.company_addresses_locations).toBe(true);
  });

  it("documents_foundation true wenn documents_module_enabled", async () => {
    const result = await evaluateSetupWizardCompletion(
      mockSupabase({ settings: { documents_module_enabled: true } }),
      "tenant-1",
    );
    expect(result.documents_foundation).toBe(true);
  });
});
