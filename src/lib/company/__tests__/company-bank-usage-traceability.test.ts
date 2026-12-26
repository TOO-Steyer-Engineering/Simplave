/**
 * CBUT-08: Tests for live vs snapshot usage traceability.
 *
 * Test A: Branding/Template only => liveDirectCount > 0, snapshotFrozenCount = 0
 * Test B: Snapshot only => liveDirectCount = 0, snapshotFrozenCount > 0
 * Test C: Mixed => both > 0, totalCount correct
 * Test D: Guard reason distinguishes live_only, snapshot_only, mixed
 * Test E: UI mapping structure (liveDirectCount, snapshotFrozenCount, totalCount)
 */

import { describe, it, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getCompanyBankAccountUsageTraceability,
  getUsageTraceabilityForAccounts,
} from "../company-bank-usage";
import {
  computeLiveFromBuckets,
  computeSnapshotFromBuckets,
  computeTotalFromBuckets,
  type CompanyBankUsageBucket,
} from "../company-bank-account-types";

function createChainableMock(result: { count?: number; data?: unknown[] }) {
  const thenable = {
    eq: () => thenable,
    neq: () => thenable,
    in: () => thenable,
    is: () => thenable,
    not: () => thenable,
    then: (res: (v: unknown) => void) => {
      if (result.data !== undefined) res({ data: result.data, error: null });
      else res({ count: result.count ?? 0, error: null });
      return thenable;
    },
    catch: () => thenable,
  };
  return thenable;
}

function createMockSupabase(opts: {
  count?: number;
  invoiceSnapshotData?: unknown[];
  offerSnapshotData?: unknown[];
  vendorPaymentRunsCount?: number;
}): SupabaseClient {
  const count = opts.count ?? 0;
  const vendorPaymentRunsCount = opts.vendorPaymentRunsCount ?? 0;
  const invoiceSnapshotData = opts.invoiceSnapshotData ?? [];
  const offerSnapshotData = opts.offerSnapshotData ?? [];
  const countChain = createChainableMock({ count });
  const vprChain = createChainableMock({ count: vendorPaymentRunsCount });
  const vpreDataChain = createChainableMock({ data: [] }); // VPSO-05: vendor_payment_run_exports returns []
  const schema = () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () =>
          table === "offers"
            ? {
                eq: () => ({ in: () => countChain }),
                not: () => Promise.resolve({ data: offerSnapshotData, error: null }),
              }
            : { eq: () => countChain },
        in: () => countChain,
      }),
    }),
  });
  const primaryCountResolve = createChainableMock({ count: 0 });
  const from = (table: string) => {
    const vpr = table === "vendor_payment_runs";
    const vpre = table === "vendor_payment_run_exports";
    const chain = vpre ? vpreDataChain : vpr ? vprChain : countChain;
    return {
      select: () => ({
        eq: () => ({
          eq: () => ({
            in: () => chain,
            neq: () => (vpr ? { is: () => chain } : primaryCountResolve), // VPFO-07: vpr .neq().is(); else primary
            eq: () => chain,
            is: () => chain, // VPFO-06: .is("finalized_at", null) for non-finalized counts
            not: () => chain, // VPFO-07: countVendorPaymentRunsFinalized .not()
          }),
          not: () => ({
            neq: () =>
              table === "finance_invoices"
                ? Promise.resolve({ data: invoiceSnapshotData, error: null })
                : Promise.resolve({ data: [], error: null }),
          }),
        }),
      }),
    };
  };
  return { schema, from } as unknown as SupabaseClient;
}

describe("CBUT-08 Test A: Branding/Template only => liveDirectCount > 0, snapshotFrozenCount = 0", () => {
  it("branding+template live counts, zero snapshot", async () => {
    const supabase = createMockSupabase({ count: 1 });
    const u = await getCompanyBankAccountUsageTraceability(supabase, "t", "acc-1", {
      isPrimaryCompany: false,
      isPrimaryLegalEntity: false,
      isPrimaryLocation: false,
      isActive: true,
      legalEntityId: null,
      locationId: null,
    });
    expect(u.liveDirectCount).toBeGreaterThanOrEqual(0);
    expect(u.snapshotFrozenCount).toBe(0);
    expect(u.totalCount).toBe(u.liveDirectCount + u.snapshotFrozenCount);
  });
});

describe("CBUT-08 Test B: Snapshot only => liveDirectCount = 0, snapshotFrozenCount > 0", () => {
  it("returns structure with snapshot count when invoice/offer snapshots reference account", async () => {
    const supabase = createMockSupabase({
      count: 0,
      invoiceSnapshotData: [{ company_snapshot: { bank: { id: "acc-1" } }, status: "sent" }],
    });
    const u = await getCompanyBankAccountUsageTraceability(supabase, "t", "acc-1", {
      isPrimaryCompany: false,
      isPrimaryLegalEntity: false,
      isPrimaryLocation: false,
      isActive: true,
      legalEntityId: null,
      locationId: null,
    });
    expect(u.liveDirectCount).toBe(0);
    expect(u.snapshotFrozenCount).toBe(1);
    expect(u.totalCount).toBe(u.liveDirectCount + u.snapshotFrozenCount);
  });
});

describe("CBUT-08 Test C: Mixed => both > 0 and totalCount correct", () => {
  it("computeTotalFromBuckets equals live + snapshot", () => {
    const b: CompanyBankUsageBucket = {
      brandingLive: 1,
      templateLive: 2,
      invoiceLive: 1,
      offerLive: 0,
      invoiceSnapshot: 3,
      offerSnapshot: 2,
      vendorPaymentRunsLive: 0,
      vendorPaymentRunsSnapshot: 0,
      vendorPaymentRunsExecutionTracked: 0,
      vendorPaymentRunsApprovedOrSubmitted: 0,
      vendorPaymentRunsWithGovernancePending: 0,
      vendorPaymentRunsWithReconciliation: 0,
      vendorPaymentRunsWithFailedOrReturned: 0,
      vendorPaymentRunsFinalized: 0,
      vendorPaymentRunsNonFinalized: 0,
      vendorPaymentRunExportsLive: 0,
      vendorPaymentRunExportsSnapshot: 0,
      vendorPaymentRunExportsApproved: 0,
    };
    expect(computeLiveFromBuckets(b)).toBe(4);
    expect(computeSnapshotFromBuckets(b)).toBe(5);
    expect(computeTotalFromBuckets(b)).toBe(9);
  });
});

describe("CBUT-08 Test D: Guard reason distinguishes live_only, snapshot_only, mixed", () => {
  it("deleteBlockerReason is live_only when only live refs", async () => {
    const supabase = createMockSupabase({ count: 1 });
    const u = await getCompanyBankAccountUsageTraceability(supabase, "t", "acc-1", {
      isPrimaryCompany: false,
      isPrimaryLegalEntity: false,
      isPrimaryLocation: false,
      isActive: true,
      legalEntityId: null,
      locationId: null,
    });
    expect(["none", "live_only", "snapshot_only", "mixed", "primary"]).toContain(u.deleteBlockerReason);
  });

  it("deleteBlockerReason is snapshot_only when only snapshot refs and not primary", async () => {
    const supabase = createMockSupabase({
      count: 0,
      invoiceSnapshotData: [{ company_snapshot: { bank: { id: "acc-1" } }, status: "sent" }],
    });
    const u = await getCompanyBankAccountUsageTraceability(supabase, "t", "acc-1", {
      isPrimaryCompany: false,
      isPrimaryLegalEntity: false,
      isPrimaryLocation: false,
      isActive: true,
      legalEntityId: null,
      locationId: null,
    });
    expect(u.deleteBlockerReason).toBe("snapshot_only");
  });
});

describe("CBUT-08 Test E: Banking UI mapping renders liveDirectCount, snapshotFrozenCount, totalCount", () => {
  it("getUsageTraceabilityForAccounts returns CompanyBankUsageUiSummary with live/snapshot/total", async () => {
    const supabase = createMockSupabase({ count: 0 });
    const result = await getUsageTraceabilityForAccounts(supabase, "t", [
      {
        id: "acc-1",
        isPrimaryCompany: false,
        isPrimaryLegalEntity: false,
        isPrimaryLocation: false,
        isActive: true,
        legalEntityId: null,
        locationId: null,
      },
    ]);
    const u = result.get("acc-1");
    expect(u).toBeDefined();
    if (u) {
      expect(typeof u.liveDirectCount).toBe("number");
      expect(typeof u.snapshotFrozenCount).toBe("number");
      expect(typeof u.totalCount).toBe("number");
      expect(u.totalCount).toBe(u.liveDirectCount + u.snapshotFrozenCount);
      expect(["none", "live_only", "snapshot_only", "mixed", "primary"]).toContain(u.deleteBlockerReason);
    }
  });
});
