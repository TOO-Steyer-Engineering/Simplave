import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getUserRuntimeEnforcementDecisions,
  getUserLegalCenter,
  getTenantLegalRuntimeOverview,
} from "../resolvers";
import { acceptActiveRuntimeLegalDocument } from "../actions";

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
  select: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  eq: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  or: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  not: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  maybeSingle: vi.fn(() => Promise.resolve({ data: null, error: null })),
  single: vi.fn(() => Promise.resolve({ data: null, error: null })),
  order: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
  limit: vi.fn(function (this: typeof mockSupabase) {
    return this;
  }),
};

describe("P2.1 User-Facing Legal Enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getUserRuntimeEnforcementDecisions returns empty when tenantId is null", async () => {
    const result = await getUserRuntimeEnforcementDecisions(
      mockSupabase as never,
      null,
      "user-1",
      "de"
    );
    expect(result).toEqual([]);
  });

  it("acceptActiveRuntimeLegalDocument rejects outdated version ids", async () => {
    const jurisdictionData = {
      data: [{ jurisdiction_code: "DE", effective_from: null, effective_to: null }],
      error: null,
    };
    const jurisdictionThenable = Object.assign(Promise.resolve(jurisdictionData), jurisdictionData);
    vi.mocked(mockSupabase.order).mockReturnValueOnce(jurisdictionThenable as never);
    vi.mocked(mockSupabase.maybeSingle as import("vitest").Mock).mockResolvedValueOnce({
      data: { active_version_id: "version-valid" },
      error: null,
    });

    const result = await acceptActiveRuntimeLegalDocument({
      tenantId: "tenant-1",
      documentKind: "terms",
      versionId: "version-outdated",
      locale: "de",
    });

    expect(result).toEqual({ ok: false, error: "version_outdated_or_invalid" });
  });
});
