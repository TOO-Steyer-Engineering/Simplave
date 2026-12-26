"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import {
  financeSteeringSavedViewEnvelopeFromQuery,
  parseFinanceSteeringSavedViewPayload,
} from "@/lib/finance/finance-steering-saved-views";
import {
  financeSteeringWatchlistRowFromDb,
  type FinanceSteeringWatchlistScope,
  type FinanceSteeringWatchlistRowDTO,
} from "@/lib/finance/finance-steering-watchlists";
import { buildFinanceSteeringWatchlistHref } from "@/lib/finance/finance-steering-watchlist-navigation";
import { Routes } from "@/lib/routes";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type FinanceSteeringWatchlistListItem = FinanceSteeringWatchlistRowDTO & {
  steeringHref: string | null;
  /** Normalized steering query (same envelope as saved views). */
  query: FinanceSteeringSingleViewQuery | null;
  customerLabel: string | null;
  projectLabel: string | null;
};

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

async function assertCanMutateWatchlist(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  tenantId: string,
  userId: string,
  row: { scope: string; created_by: string }
): Promise<{ error?: string }> {
  const scope = row.scope as string;
  const createdBy = row.created_by as string;

  if (scope === "personal") {
    if (createdBy !== userId) return { error: "forbidden_scope" };
  } else if (scope === "tenant") {
    if (!(await hasPermission(supabase, "finance.manage"))) return { error: "forbidden_scope" };
  } else if (scope === "team") {
    const can =
      (await hasPermission(supabase, "finance.manage")) ||
      (createdBy === userId && (await hasPermission(supabase, "finance.write")));
    if (!can) return { error: "forbidden_scope" };
  }
  return {};
}

function sortWatchlistListItems(items: FinanceSteeringWatchlistListItem[]): FinanceSteeringWatchlistListItem[] {
  return [...items].sort((a, b) => {
    const order = (s: FinanceSteeringWatchlistScope) => (s === "tenant" ? 0 : s === "team" ? 1 : 2);
    const oa = order(a.scope);
    const ob = order(b.scope);
    if (oa !== ob) return oa - ob;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

function itemFromRow(
  row: {
    id: string;
    scope: string;
    name: string;
    updated_at: string;
    is_archived: boolean;
    created_by: string;
    query_payload: unknown;
  },
  userId: string
): FinanceSteeringWatchlistListItem {
  const dto = financeSteeringWatchlistRowFromDb(row, userId);
  const q = parseFinanceSteeringSavedViewPayload(row.query_payload);
  const steeringHref =
    q && row.id ? buildFinanceSteeringWatchlistHref(q, row.id) : null;
  return {
    ...dto,
    steeringHref,
    query: q,
    customerLabel: null,
    projectLabel: null,
  };
}

async function enrichWatchlistContextLabels(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  tenantId: string,
  items: FinanceSteeringWatchlistListItem[]
): Promise<FinanceSteeringWatchlistListItem[]> {
  const customerIds = new Set<string>();
  const projectIds = new Set<string>();
  for (const item of items) {
    if (item.query?.customer) customerIds.add(item.query.customer);
    if (item.query?.project) projectIds.add(item.query.project);
  }
  if (customerIds.size === 0 && projectIds.size === 0) return items;

  const [customerRes, projectRes] = await Promise.all([
    customerIds.size > 0
      ? supabase
          .from("finance_customers")
          .select("id, name")
          .eq("tenant_id", tenantId)
          .in("id", [...customerIds])
      : Promise.resolve({ data: [] as { id: string; name: string | null }[] }),
    projectIds.size > 0
      ? supabase
          .from("projects")
          .select("id, name")
          .eq("tenant_id", tenantId)
          .in("id", [...projectIds])
      : Promise.resolve({ data: [] as { id: string; name: string | null }[] }),
  ]);

  const customerMap = new Map(
    (customerRes.data ?? []).map((r) => [r.id as string, (r.name as string | null) ?? null])
  );
  const projectMap = new Map(
    (projectRes.data ?? []).map((r) => [r.id as string, (r.name as string | null) ?? null])
  );

  return items.map((item) => ({
    ...item,
    customerLabel: item.query?.customer ? customerMap.get(item.query.customer) ?? null : null,
    projectLabel: item.query?.project ? projectMap.get(item.query.project) ?? null : null,
  }));
}

export async function listFinanceSteeringWatchlists(): Promise<{
  watchlists: FinanceSteeringWatchlistListItem[];
  error?: string;
}> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { watchlists: [], error: ctx.error ?? "unknown" };
  }

  const { data, error } = await ctx.supabase
    .from("finance_steering_watchlists")
    .select("id, scope, name, updated_at, is_archived, created_by, query_payload")
    .eq("tenant_id", ctx.tenantId)
    .order("updated_at", { ascending: false })
    .limit(80);

  if (error) return { watchlists: [], error: error.message };

  const items = (data ?? []).map((r) =>
    itemFromRow(
      {
        id: r.id as string,
        scope: r.scope as string,
        name: r.name as string,
        updated_at: r.updated_at as string,
        is_archived: Boolean(r.is_archived),
        created_by: r.created_by as string,
        query_payload: r.query_payload,
      },
      ctx.user.id
    )
  );
  const enriched = await enrichWatchlistContextLabels(ctx.supabase, ctx.tenantId, items);
  return { watchlists: sortWatchlistListItems(enriched) };
}

export async function createFinanceSteeringWatchlist(args: {
  name: string;
  query: FinanceSteeringSingleViewQuery;
  scope: FinanceSteeringWatchlistScope;
}): Promise<{ id?: string; steeringHref?: string; error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }

  const name = args.name.trim();
  if (!name || name.length > 120) return { error: "invalid_name" };

  if (args.scope === "tenant") {
    if (!(await hasPermission(ctx.supabase, "finance.manage"))) {
      return { error: "forbidden_scope" };
    }
  } else if (args.scope === "team") {
    if (
      !(await hasAnyPermission(ctx.supabase, ["finance.write", "finance.manage"]))
    ) {
      return { error: "forbidden_scope" };
    }
  }

  const envelope = financeSteeringSavedViewEnvelopeFromQuery(args.query);
  if (!envelope.query.dateFrom || !envelope.query.dateTo) {
    return { error: "invalid_query" };
  }

  const { data, error } = await ctx.supabase
    .from("finance_steering_watchlists")
    .insert({
      tenant_id: ctx.tenantId,
      created_by: ctx.user.id,
      scope: args.scope,
      name,
      query_payload: envelope as unknown as Record<string, unknown>,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  revalidatePath(Routes.finance.root);
  const id = data?.id as string;
  return { id, steeringHref: buildFinanceSteeringWatchlistHref(envelope.query, id) };
}

export async function updateFinanceSteeringWatchlistQuery(args: {
  id: string;
  query: FinanceSteeringSingleViewQuery;
}): Promise<{ steeringHref?: string; error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }
  if (!UUID_RE.test(args.id)) return { error: "invalid_id" };

  const { data: row, error: readErr } = await ctx.supabase
    .from("finance_steering_watchlists")
    .select("id, scope, created_by")
    .eq("id", args.id)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();

  if (readErr) return { error: readErr.message };
  if (!row) return { error: "not_found" };

  const perm = await assertCanMutateWatchlist(ctx.supabase, ctx.tenantId, ctx.user.id, row);
  if (perm.error) return perm;

  const envelope = financeSteeringSavedViewEnvelopeFromQuery(args.query);
  if (!envelope.query.dateFrom || !envelope.query.dateTo) {
    return { error: "invalid_query" };
  }

  const { error } = await ctx.supabase
    .from("finance_steering_watchlists")
    .update({
      query_payload: envelope as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    })
    .eq("id", args.id)
    .eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  revalidatePath(Routes.finance.root);
  return { steeringHref: buildFinanceSteeringWatchlistHref(envelope.query, args.id) };
}

export async function setFinanceSteeringWatchlistArchived(args: {
  id: string;
  isArchived: boolean;
}): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }
  if (!UUID_RE.test(args.id)) return { error: "invalid_id" };

  const { data: row, error: readErr } = await ctx.supabase
    .from("finance_steering_watchlists")
    .select("id, scope, created_by")
    .eq("id", args.id)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();

  if (readErr) return { error: readErr.message };
  if (!row) return { error: "not_found" };

  const perm = await assertCanMutateWatchlist(ctx.supabase, ctx.tenantId, ctx.user.id, row);
  if (perm.error) return perm;

  const { error } = await ctx.supabase
    .from("finance_steering_watchlists")
    .update({ is_archived: args.isArchived, updated_at: new Date().toISOString() })
    .eq("id", args.id)
    .eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  revalidatePath(Routes.finance.root);
  return {};
}

export async function deleteFinanceSteeringWatchlist(id: string): Promise<{ error?: string }> {
  const ctx = await requireFinanceReadContext();
  if (ctx.error || !ctx.supabase) {
    return { error: ctx.error ?? "unknown" };
  }
  if (!UUID_RE.test(id)) return { error: "invalid_id" };

  const { data: row, error: readErr } = await ctx.supabase
    .from("finance_steering_watchlists")
    .select("scope, created_by")
    .eq("id", id)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();

  if (readErr) return { error: readErr.message };
  if (!row) return { error: "not_found" };

  const perm = await assertCanMutateWatchlist(ctx.supabase, ctx.tenantId, ctx.user.id, row);
  if (perm.error) return perm;

  const { error } = await ctx.supabase.from("finance_steering_watchlists").delete().eq("id", id).eq("tenant_id", ctx.tenantId);

  if (error) return { error: error.message };

  revalidatePath(Routes.finance.steering);
  revalidatePath(Routes.finance.root);
  return {};
}
