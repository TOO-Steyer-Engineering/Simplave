"use server";

import { createClient } from "@/lib/database/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import {
  FINANCE_STEERING_USAGE_ROLLUP_KIND,
  type FinanceSteeringUsageRollupKind,
} from "@/lib/finance/finance-steering-usage-events";

async function requireFinanceRollupContext(): Promise<
  | { error: string; supabase: null; tenantId: null }
  | { error: null; supabase: Awaited<ReturnType<typeof createClient>>; tenantId: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "unauthorized", supabase: null, tenantId: null };

  if (!(await hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]))) {
    return { error: "forbidden", supabase: null, tenantId: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;
  if (!tenantId) return { error: "no_tenant", supabase: null, tenantId: null };

  return { error: null, supabase, tenantId };
}

/**
 * Increment tenant-level steering usage rollups (sparse aggregates only).
 */
export async function recordFinanceSteeringUsageRollupEvent(kind: FinanceSteeringUsageRollupKind): Promise<{
  error?: string;
}> {
  const ctx = await requireFinanceRollupContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }

  const { data: existing, error: readErr } = await ctx.supabase
    .from("finance_steering_usage_rollups")
    .select(
      "handoff_dashboard_context_opens, session_resume_count, session_forget_count, starter_preset_apply_count"
    )
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();

  if (readErr) return { error: readErr.message };

  const now = new Date().toISOString();
  const h = existing?.handoff_dashboard_context_opens ?? 0;
  const r = existing?.session_resume_count ?? 0;
  const f = existing?.session_forget_count ?? 0;
  const s = existing?.starter_preset_apply_count ?? 0;

  let patch: Record<string, unknown> = { updated_at: now };
  if (kind === FINANCE_STEERING_USAGE_ROLLUP_KIND.DASHBOARD_HANDOFF_OPEN) {
    patch = { ...patch, handoff_dashboard_context_opens: h + 1 };
  } else if (kind === FINANCE_STEERING_USAGE_ROLLUP_KIND.SESSION_RESUME) {
    patch = { ...patch, session_resume_count: r + 1 };
  } else if (kind === FINANCE_STEERING_USAGE_ROLLUP_KIND.SESSION_FORGET) {
    patch = { ...patch, session_forget_count: f + 1 };
  } else if (kind === FINANCE_STEERING_USAGE_ROLLUP_KIND.STARTER_PRESET_APPLY) {
    patch = { ...patch, starter_preset_apply_count: s + 1 };
  } else {
    return { error: "invalid_kind" };
  }

  if (!existing) {
    const insertRow: Record<string, unknown> = {
      tenant_id: ctx.tenantId,
      handoff_dashboard_context_opens: kind === FINANCE_STEERING_USAGE_ROLLUP_KIND.DASHBOARD_HANDOFF_OPEN ? 1 : 0,
      session_resume_count: kind === FINANCE_STEERING_USAGE_ROLLUP_KIND.SESSION_RESUME ? 1 : 0,
      session_forget_count: kind === FINANCE_STEERING_USAGE_ROLLUP_KIND.SESSION_FORGET ? 1 : 0,
      starter_preset_apply_count: kind === FINANCE_STEERING_USAGE_ROLLUP_KIND.STARTER_PRESET_APPLY ? 1 : 0,
      updated_at: now,
    };
    const { error } = await ctx.supabase.from("finance_steering_usage_rollups").insert(insertRow);
    if (error) return { error: error.message };
    return {};
  }

  const { error } = await ctx.supabase
    .from("finance_steering_usage_rollups")
    .update(patch)
    .eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };
  return {};
}
