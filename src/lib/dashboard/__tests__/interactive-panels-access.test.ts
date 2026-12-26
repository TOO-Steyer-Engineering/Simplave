import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAvailablePanels } from "@/lib/dashboard/panel-catalog";

/** employee=true → maybeSingle liefert einen Datensatz; sonst null. */
function makeSupabase(hasEmployee: boolean): SupabaseClient {
  const builder = {
    select: () => builder,
    eq: () => builder,
    maybeSingle: async () => ({ data: hasEmployee ? { id: "emp-1" } : null, error: null }),
  };
  return {
    auth: { getUser: async () => ({ data: { user: { email: "user@test.local" } } }) },
    rpc: async () => ({ data: true, error: null }),
    from: () => builder,
  } as unknown as SupabaseClient;
}

describe("getAvailablePanels interactive availability", () => {
  it("includes punch clock and leave request when the user has an employee record", async () => {
    const ctx = { supabase: makeSupabase(true), tenantId: "t1", userId: "u1" };
    const ids = (await getAvailablePanels(ctx)).map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(["panel.punchClock", "panel.leaveRequest"]));
  });

  it("excludes punch clock and leave request when there is no employee record", async () => {
    const ctx = { supabase: makeSupabase(false), tenantId: "t1", userId: "u1" };
    const ids = (await getAvailablePanels(ctx)).map((p) => p.id);
    expect(ids).not.toContain("panel.punchClock");
    expect(ids).not.toContain("panel.leaveRequest");
  });

  it("still returns the permission-free panels", async () => {
    const ctx = { supabase: makeSupabase(false), tenantId: "t1", userId: "u1" };
    const ids = (await getAvailablePanels(ctx)).map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(["panel.actionStrip", "panel.tasks"]));
  });
});
