/**
 * PLCA1 P8 — Anlegen/Löschen PCAR1-Zeilen (kanonische Tabelle); Konflikte über DB-Unique-Indexes.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type Pcar1MappingInsertError = "DB" | "CONFLICT";

export async function insertPcar1AssignmentRateMapping(
  supabase: SupabaseClient,
  args: {
    tenantId: string;
    projectId: string;
    mapping_scope: "project_default" | "system_planning_type";
    system_type_id: string | null;
    currency_code: string;
    rate_per_day_minor: bigint;
    rate_per_hour_minor: bigint | null;
    note: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: Pcar1MappingInsertError; message?: string }> {
  const row = {
    tenant_id: args.tenantId,
    project_id: args.projectId,
    mapping_scope: args.mapping_scope,
    system_type_id: args.system_type_id,
    currency_code: args.currency_code.trim().toUpperCase(),
    rate_per_day_minor: args.rate_per_day_minor.toString(),
    rate_per_hour_minor: args.rate_per_hour_minor === null ? null : args.rate_per_hour_minor.toString(),
    note: args.note,
  };

  const { data, error } = await supabase
    .from("project_cost_forecast_assignment_rate_mappings")
    .insert(row)
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { ok: false, error: "CONFLICT", message: error.message };
    return { ok: false, error: "DB", message: error.message };
  }
  if (data?.id == null) return { ok: false, error: "DB", message: "no id" };
  return { ok: true, id: String(data.id) };
}

export async function deletePcar1AssignmentRateMapping(
  supabase: SupabaseClient,
  args: { tenantId: string; projectId: string; mappingId: string }
): Promise<{ ok: true } | { ok: false; error: "NOT_FOUND" | "DB"; message?: string }> {
  const { data: row, error: selErr } = await supabase
    .from("project_cost_forecast_assignment_rate_mappings")
    .select("id")
    .eq("id", args.mappingId)
    .eq("tenant_id", args.tenantId)
    .eq("project_id", args.projectId)
    .maybeSingle();

  if (selErr) return { ok: false, error: "DB", message: selErr.message };
  if (row == null) return { ok: false, error: "NOT_FOUND" };

  const { error: delErr } = await supabase
    .from("project_cost_forecast_assignment_rate_mappings")
    .delete()
    .eq("id", args.mappingId)
    .eq("tenant_id", args.tenantId)
    .eq("project_id", args.projectId);

  if (delErr) return { ok: false, error: "DB", message: delErr.message };
  return { ok: true };
}
