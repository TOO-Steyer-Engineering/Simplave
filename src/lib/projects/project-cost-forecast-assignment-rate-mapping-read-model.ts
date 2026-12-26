/**
 * PCAR1 — Liest optionale Forecast-Zuordnungstabellen (Assignment → Tagessatz), tenant-/projektbezogen.
 *
 * Keine Payroll-Wahrheit; Konfiguration nur für Projects-Cost-Forecast-Zwecke.
 *
 * @see docs/projects/PCAR1_PROJECTS_COST_FORECAST_ASSIGNMENT_RATE_MAPPING_FOUNDATION.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type ProjectCostForecastAssignmentRateMappingRow = {
  id: string;
  tenant_id: string;
  project_id: string;
  mapping_scope: "project_default" | "system_planning_type";
  system_type_id: string | null;
  currency_code: string;
  rate_per_day_minor: bigint;
  /** PLCA1 P6: expliziter Stundensatz (minor/Währungseinheit pro Stunde); null = keine Stunden-Monetarisierung über diese Zeile. */
  rate_per_hour_minor: bigint | null;
  note: string | null;
};

function toBigIntMinor(v: unknown): bigint {
  if (typeof v === "bigint") return v;
  if (typeof v === "number" && Number.isFinite(v)) return BigInt(Math.trunc(v));
  const s = String(v ?? "0").trim();
  if (s === "") return BigInt(0);
  return BigInt(s);
}

function toOptionalBigIntMinor(v: unknown): bigint | null {
  if (v == null) return null;
  if (typeof v === "bigint") return v;
  if (typeof v === "number" && Number.isFinite(v)) return BigInt(Math.trunc(v));
  const s = String(v).trim();
  if (s === "") return null;
  return BigInt(s);
}

export async function loadProjectCostForecastAssignmentRateMappings(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string
): Promise<{ rows: ProjectCostForecastAssignmentRateMappingRow[]; load_error: string | null }> {
  try {
    const res = await supabase
      .from("project_cost_forecast_assignment_rate_mappings")
      .select(
        "id, tenant_id, project_id, mapping_scope, system_type_id, currency_code, rate_per_day_minor, rate_per_hour_minor, note"
      )
      .eq("tenant_id", tenantId)
      .eq("project_id", projectId)
      .order("mapping_scope", { ascending: true })
      .order("system_type_id", { ascending: true });

    if (res.error) {
      return { rows: [], load_error: res.error.message };
    }

    const rows: ProjectCostForecastAssignmentRateMappingRow[] = [];
    for (const r of res.data ?? []) {
      const scope = r.mapping_scope;
      if (scope !== "project_default" && scope !== "system_planning_type") {
        return { rows: [], load_error: `Unexpected mapping_scope: ${String(scope)}` };
      }
      rows.push({
        id: String(r.id),
        tenant_id: String(r.tenant_id),
        project_id: String(r.project_id),
        mapping_scope: scope,
        system_type_id: r.system_type_id == null ? null : String(r.system_type_id),
        currency_code: String(r.currency_code).trim().toUpperCase(),
        rate_per_day_minor: toBigIntMinor(r.rate_per_day_minor),
        rate_per_hour_minor: toOptionalBigIntMinor((r as { rate_per_hour_minor?: unknown }).rate_per_hour_minor),
        note: r.note == null ? null : String(r.note),
      });
    }

    return { rows, load_error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { rows: [], load_error: message };
  }
}
