"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import { serializeFinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import {
  financeSteeringSavedViewEnvelopeFromQuery,
  parseFinanceSteeringSavedViewPayload,
} from "@/lib/finance/finance-steering-saved-views";
import { financeSteeringPresetQueryIsAllowedAtContractLevel } from "@/lib/finance/finance-steering-saved-view-presets";
import {
  FINANCE_STEERING_ORG_PRESET_TEMPLATES,
  type FinanceSteeringOrgPresetScope,
} from "@/lib/finance/finance-steering-org-preset-templates";
import {
  financeSteeringOrgPresetRowFromDb,
  sortFinanceSteeringOrgPresetRows,
  type FinanceSteeringOrgPresetRowDTO,
} from "@/lib/finance/finance-steering-org-presets";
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

function assertAllowedQuery(query: FinanceSteeringSingleViewQuery): { ok: true } | { ok: false; error: string } {
  if (!financeSteeringPresetQueryIsAllowedAtContractLevel(query)) {
    return { ok: false, error: "blocked_query" };
  }
  return { ok: true };
}

export async function listFinanceSteeringOrgPresets(): Promise<{
  presets: FinanceSteeringOrgPresetRowDTO[];
  error?: string;
}> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { presets: [], error: ctx.error ?? "unknown" };
  }

  const { data, error } = await ctx.supabase
    .from("finance_steering_org_presets")
    .select(
      "id, scope, name, created_at, updated_at, query_payload, is_archived, is_recommended, created_by, usage_apply_count, usage_last_applied_at, is_archive_candidate, archive_candidate_marked_at"
    )
    .eq("tenant_id", ctx.tenantId)
    .order("updated_at", { ascending: false })
    .limit(80);

  if (error) return { presets: [], error: error.message };

  const presets = sortFinanceSteeringOrgPresetRows(
    (data ?? []).map((r) =>
      financeSteeringOrgPresetRowFromDb(
        {
          id: r.id as string,
          scope: r.scope as string,
          name: r.name as string,
          created_at: r.created_at as string,
          updated_at: r.updated_at as string,
          query_payload: r.query_payload,
          is_archived: Boolean(r.is_archived),
          is_recommended: Boolean(r.is_recommended),
          created_by: r.created_by as string,
          usage_apply_count: r.usage_apply_count as number | null,
          usage_last_applied_at: r.usage_last_applied_at as string | null,
          is_archive_candidate: Boolean(r.is_archive_candidate),
          archive_candidate_marked_at: r.archive_candidate_marked_at as string | null,
        },
        ctx.user.id
      )
    )
  );

  return { presets };
}

export async function createFinanceSteeringOrgPreset(args: {
  scope: FinanceSteeringOrgPresetScope;
  name: string;
  query: FinanceSteeringSingleViewQuery;
}): Promise<{ id?: string; error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }

  if (args.scope === "tenant") {
    if (!(await hasPermission(ctx.supabase, "finance.manage"))) {
      return { error: "forbidden_scope" };
    }
  } else if (args.scope === "team") {
    if (!(await hasAnyPermission(ctx.supabase, ["finance.write", "finance.manage"]))) {
      return { error: "forbidden_scope" };
    }
  }

  const allowed = assertAllowedQuery(args.query);
  if (!allowed.ok) return { error: allowed.error };

  const name = args.name.trim();
  if (!name || name.length > 120) return { error: "invalid_name" };

  const envelope = financeSteeringSavedViewEnvelopeFromQuery(args.query);

  const { data, error } = await ctx.supabase
    .from("finance_steering_org_presets")
    .insert({
      tenant_id: ctx.tenantId,
      created_by: ctx.user.id,
      scope: args.scope,
      name,
      query_payload: envelope as unknown as Record<string, unknown>,
      is_archived: false,
      is_recommended: false,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  return { id: data?.id as string };
}

export async function updateFinanceSteeringOrgPreset(args: {
  id: string;
  name?: string;
  query?: FinanceSteeringSingleViewQuery;
}): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }

  if (!UUID_RE.test(args.id)) return { error: "invalid_id" };

  if (args.query !== undefined) {
    const allowed = assertAllowedQuery(args.query);
    if (!allowed.ok) return { error: allowed.error };
  }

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
    .from("finance_steering_org_presets")
    .update(patch)
    .eq("id", args.id)
    .eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  return {};
}

export async function archiveFinanceSteeringOrgPreset(id: string): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }
  if (!UUID_RE.test(id)) return { error: "invalid_id" };

  const { error } = await ctx.supabase
    .from("finance_steering_org_presets")
    .update({ is_archived: true, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  return {};
}

export async function unarchiveFinanceSteeringOrgPreset(id: string): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }
  if (!UUID_RE.test(id)) return { error: "invalid_id" };

  const { error } = await ctx.supabase
    .from("finance_steering_org_presets")
    .update({
      is_archived: false,
      is_archive_candidate: false,
      archive_candidate_marked_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  return {};
}

export async function setFinanceSteeringOrgPresetRecommended(args: {
  id: string;
  isRecommended: boolean;
}): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }
  if (!UUID_RE.test(args.id)) return { error: "invalid_id" };

  if (!(await hasPermission(ctx.supabase, "finance.manage"))) {
    return { error: "forbidden_scope" };
  }

  const { error } = await ctx.supabase
    .from("finance_steering_org_presets")
    .update({ is_recommended: args.isRecommended, updated_at: new Date().toISOString() })
    .eq("id", args.id)
    .eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  return {};
}

export async function getFinanceSteeringOrgPresetSearchString(
  id: string
): Promise<{ searchString: string; error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { searchString: "", error: ctx.error ?? "unknown" };
  }

  if (!UUID_RE.test(id)) return { searchString: "", error: "invalid_id" };

  const { data, error } = await ctx.supabase
    .from("finance_steering_org_presets")
    .select("query_payload")
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();

  if (error) return { searchString: "", error: error.message };
  if (!data) return { searchString: "", error: "not_found" };

  const q = parseFinanceSteeringSavedViewPayload(data.query_payload);
  if (!q) return { searchString: "", error: "invalid_payload" };

  return { searchString: serializeFinanceSteeringSingleViewQuery(q).toString() };
}

export async function installFinanceSteeringOrgPresetTemplates(): Promise<{
  created: number;
  skipped: number;
  error?: string;
}> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { created: 0, skipped: 0, error: ctx.error ?? "unknown" };
  }

  if (!(await hasPermission(ctx.supabase, "finance.manage"))) {
    return { created: 0, skipped: 0, error: "forbidden_scope" };
  }

  let created = 0;
  let skipped = 0;

  for (const tmpl of FINANCE_STEERING_ORG_PRESET_TEMPLATES) {
    const { data: existing } = await ctx.supabase
      .from("finance_steering_org_presets")
      .select("id")
      .eq("tenant_id", ctx.tenantId)
      .eq("scope", tmpl.scope)
      .eq("name", tmpl.name)
      .eq("is_archived", false)
      .maybeSingle();

    if (existing?.id) {
      skipped += 1;
      continue;
    }

    const envelope = financeSteeringSavedViewEnvelopeFromQuery(tmpl.query);
    const { error } = await ctx.supabase.from("finance_steering_org_presets").insert({
      tenant_id: ctx.tenantId,
      created_by: ctx.user.id,
      scope: tmpl.scope,
      name: tmpl.name,
      query_payload: envelope as unknown as Record<string, unknown>,
      is_archived: false,
      is_recommended: tmpl.templateId === "a6_tenant_cash_in_vs_outflow_30d",
    });

    if (error) {
      skipped += 1;
      continue;
    }
    created += 1;
  }

  revalidatePath(Routes.finance.steering);
  return { created, skipped };
}

/** A8 — bump apply counters after a successful org preset apply (not a query truth). */
export async function recordFinanceSteeringOrgPresetApply(id: string): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }
  if (!UUID_RE.test(id)) return { error: "invalid_id" };

  const { data: row, error: readErr } = await ctx.supabase
    .from("finance_steering_org_presets")
    .select("usage_apply_count")
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();

  if (readErr) return { error: readErr.message };
  if (!row) return { error: "not_found" };

  const next = Number(row.usage_apply_count ?? 0) + 1;
  const { error } = await ctx.supabase
    .from("finance_steering_org_presets")
    .update({
      usage_apply_count: next,
      usage_last_applied_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };
  return {};
}

/** A8 — explicit governance flag; finance.manage only; no auto-delete. */
export async function setFinanceSteeringOrgPresetArchiveCandidate(args: {
  id: string;
  isCandidate: boolean;
}): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }
  if (!UUID_RE.test(args.id)) return { error: "invalid_id" };

  if (!(await hasPermission(ctx.supabase, "finance.manage"))) {
    return { error: "forbidden_scope" };
  }

  const now = new Date().toISOString();
  const { error } = await ctx.supabase
    .from("finance_steering_org_presets")
    .update({
      is_archive_candidate: args.isCandidate,
      archive_candidate_marked_at: args.isCandidate ? now : null,
      updated_at: now,
    })
    .eq("id", args.id)
    .eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  return {};
}
