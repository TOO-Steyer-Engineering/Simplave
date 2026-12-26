import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAvailableMetrics, isMetricAllowed, getMetricById } from "@/lib/dashboard/metric-catalog";
import { getAvailablePanels } from "@/lib/dashboard/panel-catalog";

function makeSupabase(granted: string[]): SupabaseClient {
  return {
    auth: { getUser: async () => ({ data: { user: { email: "user@test.local" } } }) },
    rpc: async (_fn: string, args: { p_key: string }) => ({
      data: granted.includes(args.p_key),
      error: null,
    }),
  } as unknown as SupabaseClient;
}

describe("getAvailableMetrics", () => {
  it("excludes finance metrics for a CRM-only user", async () => {
    const supabase = makeSupabase(["crm.read"]);
    const metrics = await getAvailableMetrics(supabase);
    expect(metrics.some((m) => m.domain === "finance")).toBe(false);
  });

  it("includes finance metrics for a finance user", async () => {
    const supabase = makeSupabase(["finance.read"]);
    const metrics = await getAvailableMetrics(supabase);
    expect(metrics.some((m) => m.domain === "finance")).toBe(true);
  });
});

describe("isMetricAllowed (on-demand API guard)", () => {
  it("denies a finance metric for a CRM-only user", async () => {
    const supabase = makeSupabase(["crm.read"]);
    const metric = getMetricById("finance.openInvoices");
    expect(metric).toBeDefined();
    expect(await isMetricAllowed(supabase, metric!)).toBe(false);
  });

  it("allows a finance metric for a finance user", async () => {
    const supabase = makeSupabase(["finance.read"]);
    const metric = getMetricById("finance.openInvoices");
    expect(await isMetricAllowed(supabase, metric!)).toBe(true);
  });
});

describe("getAvailablePanels", () => {
  it("returns permission-free panels for any user", async () => {
    const supabase = makeSupabase([]);
    const panels = await getAvailablePanels({ supabase, tenantId: null, userId: null });
    expect(panels.map((p) => p.id)).toEqual(
      expect.arrayContaining(["panel.actionStrip", "panel.tasks"])
    );
  });
});
