/**
 * PLCA1 P7A — Schreibzugriff nur auf `rate_per_hour_minor` (keine stillen Updates anderer Spalten).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type UpdatePcar1RatePerHourMinorError = "NOT_FOUND" | "DB";

export async function updatePcar1MappingRatePerHourMinor(
  supabase: SupabaseClient,
  args: { tenantId: string; projectId: string; mappingId: string; ratePerHourMinor: bigint | null }
): Promise<{ ok: true } | { ok: false; error: UpdatePcar1RatePerHourMinorError; message?: string }> {
  const { data: row, error: selErr } = await supabase
    .from("project_cost_forecast_assignment_rate_mappings")
    .select("id")
    .eq("id", args.mappingId)
    .eq("tenant_id", args.tenantId)
    .eq("project_id", args.projectId)
    .maybeSingle();

  if (selErr) return { ok: false, error: "DB", message: selErr.message };
  if (row == null) return { ok: false, error: "NOT_FOUND" };

  const payload = {
    rate_per_hour_minor: args.ratePerHourMinor === null ? null : args.ratePerHourMinor.toString(),
  };

  const { error: upErr } = await supabase
    .from("project_cost_forecast_assignment_rate_mappings")
    .update(payload)
    .eq("id", args.mappingId)
    .eq("tenant_id", args.tenantId)
    .eq("project_id", args.projectId);

  if (upErr) return { ok: false, error: "DB", message: upErr.message };
  return { ok: true };
}
