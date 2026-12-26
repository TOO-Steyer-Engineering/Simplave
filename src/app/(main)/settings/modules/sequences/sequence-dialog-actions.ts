"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import {
  isTypeAllowedForModule,
  type SequenceSettingsModule,
} from "@/lib/sequences/constants";
import {
  requireFinanceRoleForSequences,
  requireHrCoreManage,
  requireProjectsManage,
} from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

type SequenceDialogInput = {
  module: SequenceSettingsModule;
  type: string;
  name: string;
  description?: string | null;
  format_prefix?: string;
  format_infix?: string;
  padding?: number;
  reset_policy?: string;
  next_value?: number;
  year?: number | null;
  is_active?: boolean;
  site_id?: string | null;
  counter_scope?: string | null;
};

function moduleListPath(mod: SequenceSettingsModule): string {
  switch (mod) {
    case "finance":
      return Routes.settings.modules.finance.sequences;
    case "hr":
      return Routes.settings.modules.hr.sequences;
    case "projects":
      return Routes.settings.modules.projects.sequences;
    default:
      return "/settings";
  }
}

async function clientAndGuard(mod: SequenceSettingsModule) {
  const supabase = await createClient();
  const deny = `${moduleListPath(mod)}?error=forbidden`;
  switch (mod) {
    case "finance":
      await requireFinanceRoleForSequences(supabase, deny);
      break;
    case "hr":
      await requireHrCoreManage(supabase, deny);
      break;
    case "projects":
      await requireProjectsManage(supabase, deny);
      break;
    default:
      return { ok: false as const, error: "forbidden" };
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" };
  return { ok: true as const, supabase, user };
}

function parsePadding(v: number | string | undefined): number {
  const n = typeof v === "number" ? v : parseInt(String(v ?? ""), 10);
  if (Number.isNaN(n) || n < 1 || n > 20) return 5;
  return n;
}

function parseNextValue(v: number | string | undefined): number {
  const n = typeof v === "number" ? v : parseInt(String(v ?? ""), 10);
  if (Number.isNaN(n) || n < 1) return 1;
  return n;
}

/** Zähler je Kunde nur für Belegarten mit Kunden. */
const CUSTOMER_SCOPE_TYPES = new Set(["offer", "order", "invoice", "credit_note", "dunning", "delivery_note", "proforma_invoice"]);

function counterScopeFor(type: string, raw: string | null | undefined): "global" | "customer" {
  return raw === "customer" && CUSTOMER_SCOPE_TYPES.has(type) ? "customer" : "global";
}

function buildResetFields(type: string, resetPolicyRaw?: string, yearRaw?: number | null) {
  const resetPolicy =
    type === "employee"
      ? "never"
      : resetPolicyRaw === "yearly"
        ? "yearly"
        : "never";
  const year =
    type === "employee"
      ? null
      : resetPolicy === "yearly"
        ? yearRaw ?? new Date().getFullYear()
        : null;
  return { reset_policy: resetPolicy, year };
}

export async function createSequenceFromDialog(
  input: SequenceDialogInput,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const mod = input.module;
  if (mod !== "finance" && mod !== "hr" && mod !== "projects") {
    return { ok: false, error: "invalid" };
  }

  const ctx = await clientAndGuard(mod);
  if (!ctx.ok) return ctx;

  const type = input.type.trim();
  if (!type || !isTypeAllowedForModule(mod, type)) {
    return { ok: false, error: "invalid_type" };
  }

  const name = input.name.trim();
  if (!name) return { ok: false, error: "name_required" };

  const { reset_policy, year } = buildResetFields(type, input.reset_policy, input.year ?? null);
  const siteId = input.site_id?.trim() || null;

  const { data: tenantId, error: tenantErr } = await ctx.supabase.rpc("current_tenant_id");
  if (tenantErr || !tenantId) return { ok: false, error: "no_tenant" };

  const payload = {
    tenant_id: tenantId as string,
    site_id: siteId,
    type,
    name,
    description: input.description?.trim() || null,
    format_prefix: input.format_prefix?.trim() ?? "",
    format_infix: input.format_infix?.trim() ?? "",
    padding: parsePadding(input.padding),
    reset_policy,
    next_value: parseNextValue(input.next_value),
    year,
    is_active: input.is_active !== false,
    counter_scope: counterScopeFor(type, input.counter_scope),
  };

  const { data, error } = await ctx.supabase
    .schema("core")
    .from("number_sequences")
    .insert(payload)
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };

  revalidatePath(moduleListPath(mod));
  return { ok: true, id: data.id as string };
}

export async function updateSequenceFromDialog(
  id: string,
  input: Omit<SequenceDialogInput, "type" | "module"> & { module: SequenceSettingsModule },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const mod = input.module;
  if (!id) return { ok: false, error: "missing_id" };

  const ctx = await clientAndGuard(mod);
  if (!ctx.ok) return ctx;

  const { data: row, error: fetchErr } = await ctx.supabase
    .schema("core")
    .from("number_sequences")
    .select("id, type")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !row?.type) return { ok: false, error: "not_found" };
  const rowType = row.type as string;
  if (!isTypeAllowedForModule(mod, rowType)) return { ok: false, error: "forbidden" };

  const name = input.name.trim();
  if (!name) return { ok: false, error: "name_required" };

  const { reset_policy, year } = buildResetFields(rowType, input.reset_policy, input.year ?? null);
  const siteId = input.site_id?.trim() || null;

  const { error } = await ctx.supabase
    .schema("core")
    .from("number_sequences")
    .update({
      site_id: siteId,
      name,
      description: input.description?.trim() || null,
      format_prefix: input.format_prefix?.trim() ?? "",
      format_infix: input.format_infix?.trim() ?? "",
      padding: parsePadding(input.padding),
      reset_policy,
      next_value: parseNextValue(input.next_value),
      year,
      is_active: input.is_active !== false,
      counter_scope: counterScopeFor(rowType, input.counter_scope),
    })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };

  revalidatePath(moduleListPath(mod));
  return { ok: true };
}
