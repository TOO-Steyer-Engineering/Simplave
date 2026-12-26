"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import { serializeFinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import {
  financeSteeringSavedViewEnvelopeFromQuery,
  financeSteeringSingleViewQuerySignature,
  parseFinanceSteeringSavedViewPayload,
  type FinanceSteeringSavedViewRowDTO,
} from "@/lib/finance/finance-steering-saved-views";
import { Routes } from "@/lib/routes";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function requireFinanceReadContext(): Promise<
  | { error: string; supabase: null; user: null; tenantId: null }
  | { error: null; supabase: Awaited<ReturnType<typeof createClient>>; user: { id: string }; tenantId: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "unauthorized", supabase: null, user: null, tenantId: null };

  if (!(await hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]))) {
    return { error: "forbidden", supabase: null, user: null, tenantId: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;
  if (!tenantId) return { error: "no_tenant", supabase: null, user: null, tenantId: null };

  return { error: null, supabase, user: { id: user.id }, tenantId };
}

export async function listFinanceSteeringSavedViews(): Promise<{
  views: FinanceSteeringSavedViewRowDTO[];
  error?: string;
}> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { views: [], error: ctx.error ?? "unknown" };
  }

  const { data, error } = await ctx.supabase
    .from("finance_steering_saved_views")
    .select("id, name, updated_at, query_payload, usage_apply_count, usage_last_applied_at")
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error) return { views: [], error: error.message };

  return {
    views: (data ?? []).map((r) => {
      const q = parseFinanceSteeringSavedViewPayload(r.query_payload);
      return {
        id: r.id as string,
        name: r.name as string,
        updatedAt: r.updated_at as string,
        querySignature: q ? financeSteeringSingleViewQuerySignature(q) : "",
        usageApplyCount: Number(r.usage_apply_count ?? 0),
        usageLastAppliedAt: (r.usage_last_applied_at as string | null) ?? null,
      };
    }),
  };
}

export async function createFinanceSteeringSavedView(args: {
  name: string;
  query: FinanceSteeringSingleViewQuery;
}): Promise<{ id?: string; error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }

  const name = args.name.trim();
  if (!name || name.length > 120) return { error: "invalid_name" };

  const envelope = financeSteeringSavedViewEnvelopeFromQuery(args.query);

  const { data, error } = await ctx.supabase
    .from("finance_steering_saved_views")
    .insert({
      tenant_id: ctx.tenantId,
      created_by: ctx.user.id,
      name,
      query_payload: envelope as unknown as Record<string, unknown>,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  return { id: data?.id as string };
}

export async function updateFinanceSteeringSavedView(args: {
  id: string;
  name?: string;
  query?: FinanceSteeringSingleViewQuery;
}): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }

  if (!UUID_RE.test(args.id)) return { error: "invalid_id" };

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (args.name !== undefined) {
    const name = args.name.trim();
    if (!name || name.length > 120) return { error: "invalid_name" };
    patch.name = name;
  }
  if (args.query !== undefined) {
    patch.query_payload = financeSteeringSavedViewEnvelopeFromQuery(args.query) as unknown as Record<
      string,
      unknown
    >;
  }

  if (Object.keys(patch).length <= 1) return { error: "nothing_to_update" };

  const { error } = await ctx.supabase
    .from("finance_steering_saved_views")
    .update(patch)
    .eq("id", args.id)
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  return {};
}

export async function deleteFinanceSteeringSavedView(id: string): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }

  if (!UUID_RE.test(id)) return { error: "invalid_id" };

  const { error } = await ctx.supabase
    .from("finance_steering_saved_views")
    .delete()
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  return {};
}

/** Returns relative search string (no leading ?) for router.push */
export async function getFinanceSteeringSavedViewSearchString(
  id: string
): Promise<{ searchString: string; error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { searchString: "", error: ctx.error ?? "unknown" };
  }

  if (!UUID_RE.test(id)) return { searchString: "", error: "invalid_id" };

  const { data, error } = await ctx.supabase
    .from("finance_steering_saved_views")
    .select("query_payload")
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id)
    .maybeSingle();

  if (error) return { searchString: "", error: error.message };
  if (!data) return { searchString: "", error: "not_found" };

  const q = parseFinanceSteeringSavedViewPayload(data.query_payload);
  if (!q) return { searchString: "", error: "invalid_payload" };

  return { searchString: serializeFinanceSteeringSingleViewQuery(q).toString() };
}

/** A8 — bump apply counters after a successful personal saved view apply. */
export async function recordFinanceSteeringSavedViewApply(id: string): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }
  if (!UUID_RE.test(id)) return { error: "invalid_id" };

  const { data: row, error: readErr } = await ctx.supabase
    .from("finance_steering_saved_views")
    .select("usage_apply_count")
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id)
    .maybeSingle();

  if (readErr) return { error: readErr.message };
  if (!row) return { error: "not_found" };

  const next = Number(row.usage_apply_count ?? 0) + 1;
  const { error } = await ctx.supabase
    .from("finance_steering_saved_views")
    .update({
      usage_apply_count: next,
      usage_last_applied_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id);

  if (error) return { error: error.message };
  return {};
}
