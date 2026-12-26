/**
 * PCAR1 — Assignment → Rate Mapping Foundation (Auflösung + Priorität, begrenzte Teilberechnung).
 *
 * Priorität: 1) konfiguriert pro system_planning_type, 2) konfiguriert Projekt-Default,
 * 3) FPBF1-blended Planbetrag pro Kalender-Zelle (Fallback, kein Tarif),
 * 4) unaufgelöst (z. B. Custom-Typ ohne Mapping, keine Planbasis).
 *
 * Mengeneinheit: eine Planungszelle = ein Tag (PCCI1/PCAF1); keine Stunden-Spalte.
 *
 * @see docs/projects/PCAR1_PROJECTS_COST_FORECAST_ASSIGNMENT_RATE_MAPPING_FOUNDATION.md
 */

import type { PlanningAssignmentInputRow, ProjectCostForecastInputContext } from "@/lib/projects/project-cost-forecast-input-read-model";
import type { ProjectCostForecastCalculationResult } from "@/lib/projects/project-cost-forecast-calculation";
import type { ProjectCostForecastAssignmentRateMappingRow } from "@/lib/projects/project-cost-forecast-assignment-rate-mapping-read-model";

/** Reihenfolge der Auflösungslogik (Dokumentation / UI). */
export const RATE_MAPPING_RESOLUTION_PRIORITY_ORDER = [
  "configured_system_planning_type",
  "configured_project_default",
  "fpbf_blended_per_assignment_day",
  "unresolved",
] as const;

export type RateMappingResolutionKind =
  | "resolved_configured_system_type"
  | "resolved_configured_project_default"
  | "fallback_fpbf_blended_per_day"
  | "unresolved";

export type AssignmentRateMappingFoundation = {
  foundation_id: "PCAR1";
  quantity_unit: "planning_day_cell";
  resolution_priority_order: readonly string[];
  primary_currency_code: string;
  /** Summe nur für Zellen mit auflösbarem Satz in primary_currency_code (kein Mix in einer Summe). */
  preview_total_minor_same_currency: bigint;
  partial_calculation_eligible: boolean;
  cell_counts: {
    total: number;
    resolved_configured: number;
    resolved_configured_other_currency: number;
    fallback_blended: number;
    unresolved: number;
  };
  fpbf_blended_per_day: { currency_code: string; minor_per_day: bigint } | null;
  gap_closure: {
    semantic_gap_closed: "config_table_plus_fpbf_fallback";
    custom_planning_type_without_mapping: "uses_project_default_or_blended_or_unresolved";
  };
};

function max1(n: number): number {
  return n < 1 ? 1 : n;
}

export function buildSystemTypeMap(
  rows: readonly ProjectCostForecastAssignmentRateMappingRow[]
): Map<string, ProjectCostForecastAssignmentRateMappingRow> {
  const m = new Map<string, ProjectCostForecastAssignmentRateMappingRow>();
  for (const r of rows) {
    if (r.mapping_scope === "system_planning_type" && r.system_type_id != null) {
      m.set(r.system_type_id, r);
    }
  }
  return m;
}

export function projectDefaultRow(
  rows: readonly ProjectCostForecastAssignmentRateMappingRow[]
): ProjectCostForecastAssignmentRateMappingRow | null {
  return rows.find((r) => r.mapping_scope === "project_default") ?? null;
}

export function computeFpbfBlendedPerDay(
  forecast: Pick<ProjectCostForecastCalculationResult, "forecast_totals_by_currency" | "scenario_id">,
  assignmentCellCount: number
): { currency_code: string; minor_per_day: bigint } | null {
  if (forecast.scenario_id == null) return null;
  const totals = forecast.forecast_totals_by_currency;
  if (totals.length === 0) return null;
  const primary = totals[0];
  if (primary == null) return null;
  const denom = BigInt(max1(assignmentCellCount));
  return {
    currency_code: primary.currency_code,
    minor_per_day: primary.sum_minor / denom,
  };
}

export type Pcar1CellOutcome =
  | { tag: "resolved_system"; minor: bigint }
  | { tag: "resolved_default"; minor: bigint }
  | { tag: "fallback_blended"; minor: bigint }
  | { tag: "wrong_currency" }
  | { tag: "unresolved" };

/** Pro Planungszelle: Tarifauflösung gemäß PCAR1-Priorität (PCRF1-kanonische Tabelle + FPBF-Fallback). */
export function resolveAssignmentCellToRateMinor(
  row: PlanningAssignmentInputRow,
  primaryCurrency: string,
  systemMap: Map<string, ProjectCostForecastAssignmentRateMappingRow>,
  defaultRow: ProjectCostForecastAssignmentRateMappingRow | null,
  blended: { currency_code: string; minor_per_day: bigint } | null
): Pcar1CellOutcome {
  if (row.type_kind === "SYSTEM" && row.system_type_id != null) {
    const sys = systemMap.get(row.system_type_id);
    if (sys != null) {
      if (sys.currency_code !== primaryCurrency) return { tag: "wrong_currency" };
      return { tag: "resolved_system", minor: sys.rate_per_day_minor };
    }
  }

  if (defaultRow != null) {
    if (defaultRow.currency_code !== primaryCurrency) return { tag: "wrong_currency" };
    return { tag: "resolved_default", minor: defaultRow.rate_per_day_minor };
  }

  if (blended != null && blended.currency_code === primaryCurrency) {
    return { tag: "fallback_blended", minor: blended.minor_per_day };
  }

  return { tag: "unresolved" };
}

export function buildAssignmentRateMappingFoundation(
  inputCtx: ProjectCostForecastInputContext,
  forecastCalculation: ProjectCostForecastCalculationResult,
  mappingRows: readonly ProjectCostForecastAssignmentRateMappingRow[]
): AssignmentRateMappingFoundation {
  const totals = forecastCalculation.forecast_totals_by_currency;
  const primaryCurrency = totals.length > 0 ? totals[0].currency_code : "EUR";

  const systemMap = buildSystemTypeMap(mappingRows);
  const def = projectDefaultRow(mappingRows);
  const blended = computeFpbfBlendedPerDay(forecastCalculation, inputCtx.planning_entry_count);

  let preview = BigInt(0);
  let resolvedCfg = 0;
  let resolvedOther = 0;
  let fallback = 0;
  let unresolved = 0;

  for (const row of inputCtx.planning_assignments) {
    const out = resolveAssignmentCellToRateMinor(row, primaryCurrency, systemMap, def, blended);
    if (out.tag === "wrong_currency") {
      resolvedOther += 1;
      continue;
    }
    if (out.tag === "unresolved") {
      unresolved += 1;
      continue;
    }
    if (out.tag === "resolved_system" || out.tag === "resolved_default") {
      resolvedCfg += 1;
      preview += out.minor;
      continue;
    }
    if (out.tag === "fallback_blended") {
      fallback += 1;
      preview += out.minor;
    }
  }

  const total = inputCtx.planning_assignments.length;
  const partialEligible = resolvedCfg + fallback > 0 || preview > BigInt(0);

  return {
    foundation_id: "PCAR1",
    quantity_unit: "planning_day_cell",
    resolution_priority_order: RATE_MAPPING_RESOLUTION_PRIORITY_ORDER,
    primary_currency_code: primaryCurrency,
    preview_total_minor_same_currency: preview,
    partial_calculation_eligible: partialEligible,
    cell_counts: {
      total,
      resolved_configured: resolvedCfg,
      resolved_configured_other_currency: resolvedOther,
      fallback_blended: fallback,
      unresolved,
    },
    fpbf_blended_per_day: blended,
    gap_closure: {
      semantic_gap_closed: "config_table_plus_fpbf_fallback",
      custom_planning_type_without_mapping: "uses_project_default_or_blended_or_unresolved",
    },
  };
}
