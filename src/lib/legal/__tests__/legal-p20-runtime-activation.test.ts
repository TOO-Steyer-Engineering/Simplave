import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  assignTenantLegalRuntime,
  activateTenantLegalRuntime,
  rollbackTenantLegalRuntime,
  saveTenantAcceptanceRuntimeConfig,
} from "../actions";
import * as resolvers from "../resolvers";

vi.mock("@/lib/database/server", () => ({
  createClient: vi.fn(() => mockSupabase),
}));

const mockSupabase = {
  auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
  schema: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  from: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  insert: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  update: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  select: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  eq: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  single: vi.fn(function (this: typeof mockSupabase) {
    return Promise.resolve({ data: null, error: null });
  }),
  maybeSingle: vi.fn(function (this: typeof mockSupabase) {
    return Promise.resolve({ data: null, error: null });
  }),
};

describe("P2.0 Legal Runtime Activation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(mockSupabase.auth.getUser).mockResolvedValue({ data: { user: { id: "user-1" } } });
  });

  it("assignTenantLegalRuntime rejects non-releasable jurisdictions", async () => {
    vi.spyOn(resolvers, "evaluateLegalReleaseStatus").mockResolvedValue({
      jurisdictionCode: "DE",
      releaseStatus: "not_releasable",
      requiredDocsPublished: false,
      internalQAPassed: false,
      counselClosureSatisfied: false,
      blockingResidualRisksCount: 1,
      acceptedResidualRisksCount: 0,
      latestReleaseSnapshotId: null,
    });

    const result = await assignTenantLegalRuntime({
      tenantId: "tenant-1",
      jurisdictionCode: "DE",
    });

    expect(result).toEqual({ ok: false, error: "jurisdiction_not_releasable" });
  });

  it("saveTenantAcceptanceRuntimeConfig validates enforcement mode", async () => {
    const result = await saveTenantAcceptanceRuntimeConfig({
      tenantId: "tenant-1",
      jurisdictionCode: "DE",
      documentKind: "privacy_notice",
      enforcementMode: "invalid_mode",
    });

    expect(result).toEqual({ ok: false, error: "invalid_enforcement_mode" });
  });

  it("rollbackTenantLegalRuntime rejects when rollback is not allowed", async () => {
    vi.mocked(mockSupabase.single as import("vitest").Mock).mockResolvedValueOnce({
      data: {
        id: "a1",
        tenant_id: "t1",
        jurisdiction_code: "DE",
        rollback_allowed: false,
        previous_assignment_id: "p1",
      },
      error: null,
    });

    const result = await rollbackTenantLegalRuntime({
      assignmentId: "a1",
      previousAssignmentId: "p1",
    });

    expect(result).toEqual({ ok: false, error: "rollback_not_allowed" });
  });
});
