"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasAddonAccess } from "@/lib/plus/requireAddonAccess";
import type { PlusAnalyticsViewFilters } from "@/lib/finance/receivables-plus-analytics";
import type {
  OpenItemsCanonicalQuery,
  ReceivablesSavedViewSurface,
} from "@/lib/finance/receivables-saved-views";
import { plusAnalyticsFiltersToQueryString } from "@/lib/finance/receivables-plus-analytics";
import {
  openItemsCanonicalToQueryString,
  openItemsCanonicalToStorableJson,
  parseOpenItemsFiltersFromStored,
  parsePlusFiltersFromStored,
  plusFiltersToStorableJson,
} from "@/lib/finance/receivables-saved-views";
import { Routes } from "@/lib/routes";

export type ReceivablesSavedViewRowDTO = {
  id: string;
  surface: ReceivablesSavedViewSurface;
  name: string;
  isDefault: boolean;
  updatedAt: string;
};

async function requirePlusAndTenant() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "unauthorized" as const, supabase: null, user: null, tenantId: null };

  if (!(await hasAddonAccess("finance_plus", supabase))) {
    return { error: "forbidden" as const, supabase: null, user: null, tenantId: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;
  if (!tenantId) return { error: "no_tenant" as const, supabase, user, tenantId: null };

  return { error: null, supabase, user, tenantId };
}

export async function listReceivablesSavedViews(
  surface: ReceivablesSavedViewSurface
): Promise<{ views: ReceivablesSavedViewRowDTO[]; error?: string }> {
  const ctx = await requirePlusAndTenant();
  if (ctx.error || !ctx.supabase || !ctx.user || !ctx.tenantId) {
    return { views: [], error: ctx.error ?? "unknown" };
  }

  const { data, error } = await ctx.supabase
    .from("finance_receivables_saved_views")
    .select("id, surface, name, is_default, updated_at")
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id)
    .eq("surface", surface)
    .order("is_default", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error) return { views: [], error: error.message };

  return {
    views: (data ?? []).map((r) => ({
      id: r.id as string,
      surface: r.surface as ReceivablesSavedViewSurface,
      name: r.name as string,
      isDefault: !!r.is_default,
      updatedAt: r.updated_at as string,
    })),
  };
}

export async function createReceivablesSavedView(args: {
  surface: ReceivablesSavedViewSurface;
  name: string;
  filters: PlusAnalyticsViewFilters | OpenItemsCanonicalQuery;
}): Promise<{ id?: string; error?: string }> {
  const ctx = await requirePlusAndTenant();
  if (ctx.error || !ctx.supabase || !ctx.user || !ctx.tenantId) {
    return { error: ctx.error ?? "unknown" };
  }

  const name = args.name.trim();
  if (!name || name.length > 120) return { error: "invalid_name" };

  let filtersObj: Record<string, string>;
  if (args.surface === "plus_analytics") {
    filtersObj = plusFiltersToStorableJson(args.filters as PlusAnalyticsViewFilters);
  } else {
    filtersObj = openItemsCanonicalToStorableJson(args.filters as OpenItemsCanonicalQuery);
  }

  const { data, error } = await ctx.supabase
    .from("finance_receivables_saved_views")
    .insert({
      tenant_id: ctx.tenantId,
      created_by: ctx.user.id,
      surface: args.surface,
      name,
      filters: filtersObj,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  revalidateReceivablesPaths(args.surface);
  return { id: data?.id as string };
}

export async function deleteReceivablesSavedView(id: string): Promise<{ error?: string }> {
  const ctx = await requirePlusAndTenant();
  if (ctx.error || !ctx.supabase || !ctx.user || !ctx.tenantId) {
    return { error: ctx.error ?? "unknown" };
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) return { error: "invalid_id" };

  const { data: row } = await ctx.supabase
    .from("finance_receivables_saved_views")
    .select("surface")
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id)
    .maybeSingle();

  const { error } = await ctx.supabase
    .from("finance_receivables_saved_views")
    .delete()
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id);

  if (error) return { error: error.message };

  if (row?.surface) revalidateReceivablesPaths(row.surface as ReceivablesSavedViewSurface);
  return {};
}

export async function setDefaultReceivablesSavedView(args: {
  id: string | null;
  surface: ReceivablesSavedViewSurface;
}): Promise<{ error?: string }> {
  const ctx = await requirePlusAndTenant();
  if (ctx.error || !ctx.supabase || !ctx.user || !ctx.tenantId) {
    return { error: ctx.error ?? "unknown" };
  }

  if (args.id === null) {
    await ctx.supabase
      .from("finance_receivables_saved_views")
      .update({ is_default: false, updated_at: new Date().toISOString() })
      .eq("tenant_id", ctx.tenantId)
      .eq("created_by", ctx.user.id)
      .eq("surface", args.surface);
    revalidateReceivablesPaths(args.surface);
    return {};
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(args.id)) return { error: "invalid_id" };

  await ctx.supabase
    .from("finance_receivables_saved_views")
    .update({ is_default: false, updated_at: new Date().toISOString() })
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id)
    .eq("surface", args.surface);

  const { error } = await ctx.supabase
    .from("finance_receivables_saved_views")
    .update({ is_default: true, updated_at: new Date().toISOString() })
    .eq("id", args.id)
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id)
    .eq("surface", args.surface);

  if (error) return { error: error.message };
  revalidateReceivablesPaths(args.surface);
  return {};
}

export async function getReceivablesSavedViewQuery(
  id: string
): Promise<{ query: string; surface?: ReceivablesSavedViewSurface; error?: string }> {
  const ctx = await requirePlusAndTenant();
  if (ctx.error || !ctx.supabase || !ctx.user || !ctx.tenantId) {
    return { query: "", error: ctx.error ?? "unknown" };
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) return { query: "", error: "invalid_id" };

  const { data, error } = await ctx.supabase
    .from("finance_receivables_saved_views")
    .select("surface, filters")
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .eq("created_by", ctx.user.id)
    .maybeSingle();

  if (error) return { query: "", error: error.message };
  if (!data) return { query: "", error: "not_found" };

  const surface = data.surface as ReceivablesSavedViewSurface;
  const filters = data.filters as Record<string, unknown>;

  if (surface === "plus_analytics") {
    const f = parsePlusFiltersFromStored(filters);
    return { query: plusAnalyticsFiltersToQueryString(f), surface };
  }

  const f = parseOpenItemsFiltersFromStored(filters);
  return { query: openItemsCanonicalToQueryString(f), surface };
}

function revalidateReceivablesPaths(surface: ReceivablesSavedViewSurface) {
  revalidatePath(Routes.finance.receivablesAnalytics);
  if (surface === "open_items") revalidatePath(Routes.finance.openItems);
}
