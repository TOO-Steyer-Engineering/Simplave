import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadDashboardActionItems } from "@/lib/dashboard/dashboard-action-items";

/**
 * Chainable Supabase mock:
 * - rpc("has_permission") drives the per-domain gates.
 * - from(...).select().eq()/.in()/... is awaitable and returns a POSITIVE count,
 *   so any domain whose gate is (wrongly) open would produce action items. A
 *   closed gate must therefore be the reason a domain contributes nothing.
 * - maybeSingle() returns no employee, so the unconditional manager-approvals
 *   loader short-circuits to 0 regardless of counts.
 */
function makeSupabase(granted: string[]): SupabaseClient {
  const builder: Record<string, unknown> = {};
  const chain = () => builder;
  Object.assign(builder, {
    select: chain,
    eq: chain,
    in: chain,
    gte: chain,
    lte: chain,
    lt: chain,
    not: chain,
    is: chain,
    order: chain,
    limit: chain,
    maybeSingle: async () => ({ data: null, error: null }),
    then: (resolve: (v: { count: number; error: null }) => unknown) =>
      resolve({ count: 4, error: null }),
  });
  return {
    auth: { getUser: async () => ({ data: { user: { email: "user@test.local" } } }) },
    rpc: async (_fn: string, args: { p_key: string }) => ({
      data: granted.includes(args.p_key),
      error: null,
    }),
    from: () => builder,
  } as unknown as SupabaseClient;
}

describe("loadDashboardActionItems access enforcement", () => {
  it("returns no finance/projects/hr items for a CRM-only user", async () => {
    const supabase = makeSupabase(["crm.read"]);
    const items = await loadDashboardActionItems(supabase, "tenant-1", "user-1");
    expect(items).toEqual([]);
  });

  it("produces HR items once the HR gate is open (proves the gate drives the result)", async () => {
    const supabase = makeSupabase(["hr.read"]);
    const items = await loadDashboardActionItems(supabase, "tenant-1", "user-1");
    const ids = items.map((i) => i.id);
    expect(ids).toEqual(
      expect.arrayContaining(["hr.expiringQualifications", "hr.pendingOnboardings"])
    );
  });
});
