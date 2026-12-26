import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isWidgetAllowed, filterAllowed } from "@/lib/dashboard/widget-access";

function makeSupabase(granted: string[]): SupabaseClient {
  return {
    auth: { getUser: async () => ({ data: { user: { email: "user@test.local" } } }) },
    rpc: async (_fn: string, args: { p_key: string }) => ({
      data: granted.includes(args.p_key),
      error: null,
    }),
  } as unknown as SupabaseClient;
}

function ctxFor(granted: string[]) {
  return { supabase: makeSupabase(granted), tenantId: "t1", userId: "u1" };
}

describe("isWidgetAllowed", () => {
  it("allows when permissions are empty", async () => {
    expect(await isWidgetAllowed(ctxFor([]), { permissions: [] })).toBe(true);
  });

  it("allows when the user holds any required permission", async () => {
    const ctx = ctxFor(["finance.read"]);
    expect(await isWidgetAllowed(ctx, { permissions: ["finance.read", "finance.manage"] })).toBe(true);
  });

  it("denies when the user holds none of the required permissions", async () => {
    const ctx = ctxFor(["crm.read"]);
    expect(await isWidgetAllowed(ctx, { permissions: ["finance.read"] })).toBe(false);
  });

  it("denies when the availability check fails even if permission passes", async () => {
    const ctx = ctxFor(["hr.read"]);
    const spec = { permissions: ["hr.read"], availability: async () => false };
    expect(await isWidgetAllowed(ctx, spec)).toBe(false);
  });

  it("passes the context into the availability check", async () => {
    const ctx = ctxFor([]);
    const spec = {
      permissions: [],
      availability: (c: { userId: string | null }) => c.userId === "u1",
    };
    expect(await isWidgetAllowed(ctx, spec)).toBe(true);
  });
});

describe("filterAllowed", () => {
  it("keeps only items the user may access", async () => {
    const ctx = ctxFor(["crm.read"]);
    const items = [
      { id: "a", permissions: ["crm.read"] },
      { id: "b", permissions: ["finance.read"] },
      { id: "c", permissions: [] },
    ];
    const out = await filterAllowed(ctx, items);
    expect(out.map((i) => i.id)).toEqual(["a", "c"]);
  });
});
