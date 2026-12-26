import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createLegalRuntimeNotifications,
  hasRecentLegalRuntimeNotification,
  getTenantLegalAdminUserIds,
} from "../notifications";
import { getTenantLegalRuntimeOverviewAction } from "../actions";

vi.mock("@/lib/database/server", () => ({
  createClient: vi.fn(() => mockSupabaseForActions),
}));
vi.mock("@/lib/permissions/requirePermission", () => ({
  hasPermission: vi.fn(),
}));

const mockSupabaseForActions = {
  auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
  schema: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  in: vi.fn().mockReturnThis(),
  gte: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  not: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
};

function createChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, unknown> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.in = vi.fn().mockReturnValue(chain);
  chain.gte = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockReturnValue(chain);
  chain.maybeSingle = vi.fn().mockResolvedValue(result);
  return Object.assign(chain, {
    then: (onFulfilled?: (v: typeof result) => unknown) =>
      Promise.resolve(result).then(onFulfilled as (v: typeof result) => unknown),
  });
}

describe("P2.2 Legal Runtime Notifications", () => {
  let mockSupabase: {
    from: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockSupabase = {
      from: vi.fn(),
    };
  });

  it("getTenantLegalAdminUserIds returns empty when no legal.admin permission", async () => {
    mockSupabase.from
      .mockReturnValueOnce(createChain({ data: null, error: null }))
      .mockReturnValue(createChain({ data: [], error: null }));
    const result = await getTenantLegalAdminUserIds(mockSupabase as never, "tenant-1");
    expect(result).toEqual([]);
  });

  it("getTenantLegalAdminUserIds returns user ids when permission exists", async () => {
    mockSupabase.from
      .mockReturnValueOnce(createChain({ data: { id: "perm-1" }, error: null }))
      .mockReturnValueOnce(createChain({ data: [{ role_id: "role-1" }], error: null }))
      .mockReturnValueOnce(createChain({ data: [{ user_id: "user-1" }, { user_id: "user-2" }], error: null }));
    const result = await getTenantLegalAdminUserIds(mockSupabase as never, "tenant-1");
    expect(result).toContain("user-1");
    expect(result).toContain("user-2");
  });

  it("hasRecentLegalRuntimeNotification returns false when no recent notification", async () => {
    mockSupabase.from.mockReturnValue(createChain({ data: [], error: null }));
    const result = await hasRecentLegalRuntimeNotification(
      mockSupabase as never,
      "tenant-1",
      "LEGAL_RUNTIME_ADOPTION_MILESTONE_50"
    );
    expect(result).toBe(false);
  });

  it("hasRecentLegalRuntimeNotification returns true when recent notification exists", async () => {
    mockSupabase.from.mockReturnValue(createChain({ data: [{ id: "n-1" }], error: null }));
    const result = await hasRecentLegalRuntimeNotification(
      mockSupabase as never,
      "tenant-1",
      "LEGAL_RUNTIME_ADOPTION_MILESTONE_50"
    );
    expect(result).toBe(true);
  });

  it("createLegalRuntimeNotifications returns 0 when no admin users", async () => {
    mockSupabase.from.mockReturnValue(createChain({ data: null, error: null }));
    const count = await createLegalRuntimeNotifications(
      mockSupabase as never,
      "tenant-1",
      "adoption_milestone_50",
      "Test",
      "Body",
      "/link"
    );
    expect(count).toBe(0);
  });
});

describe("P2.2 Tenant Role Guarding", () => {
  it("getTenantLegalRuntimeOverviewAction returns null when user lacks legal.admin", async () => {
    const { hasPermission } = await import("@/lib/permissions/requirePermission");
    vi.mocked(hasPermission).mockResolvedValue(false);
    const result = await getTenantLegalRuntimeOverviewAction("tenant-1");
    expect(result).toBeNull();
  });
});
