/**
 * PLCA1 P6 — Stunden-Monetarisierung: Auflösung expliziter Stundensätze aus PCAR1.
 *
 * Kanonische Satzbasis: `project_cost_forecast_assignment_rate_mappings.rate_per_hour_minor` (nullable).
 * Priorität: konfiguriertes system_planning_type → project_default. Kein rate_per_day_minor, kein FPBF-Blend.
 * Mengenbasis: ausschließlich P4-`hours_resolution` (planned_hours → default_hours → uncovered).
 *
 * @see docs/projects/PLCA1_P6_HOURS_MONETIZATION_DECISION_AND_FOUNDATION.md
 */

import type { PlanningHoursResolved } from "@/lib/planning/planning-hours-resolution";
import type { ProjectCostForecastAssignmentRateMappingRow } from "@/lib/projects/project-cost-forecast-assignment-rate-mapping-read-model";
import { buildSystemTypeMap, projectDefaultRow } from "@/lib/projects/project-cost-forecast-assignment-rate-mapping-foundation";

/** Minimale Zeilenform für P6-Auflösung (vermeidet Zirkelimport zum Input-Read-Model). */
export type AssignmentRowForHoursMonetary = {
  type_kind: "SYSTEM" | "CUSTOM" | null;
  system_type_id: string | null;
  hours_resolution: PlanningHoursResolved;
};

/** Reihenfolge der Stundensatz-Auflösung (Dokumentation / Tests). */
export const HOURS_MONETARY_RATE_RESOLUTION_PRIORITY_ORDER = [
  "configured_system_planning_type_hourly",
  "configured_project_default_hourly",
  "monetary_uncovered",
] as const;

export type PlanningHoursMonetaryResolution =
  | { kind: "skipped_hours_uncovered" }
  | {
      kind: "monetary_resolved";
      currency_code: string;
      rate_per_hour_minor: bigint;
      cell_minor: bigint;
    }
  /** Nur wenn kein expliziter Stundensatz (rate_per_hour_minor) in PCAR1 greift. */
  | { kind: "monetary_uncovered"; reason: "no_mapping_hourly_rate" };

export function multiplyResolvedHoursByRateMinor(hours: number, ratePerHourMinor: bigint): bigint {
  if (!Number.isFinite(hours) || hours <= 0) return BigInt(0);
  const rateNum = Number(ratePerHourMinor);
  if (!Number.isFinite(rateNum) || rateNum < 0) return BigInt(0);
  return BigInt(Math.round(hours * rateNum));
}

export type HourlyRateMinorOutcome =
  | { tag: "resolved"; currency_code: string; rate_per_hour_minor: bigint }
  | { tag: "no_hourly_rate" };

/** Pro Zuweisungszelle: expliziter Stundensatz gemäß PCAR1 P6 (nur rate_per_hour_minor). */
export function resolveAssignmentCellToHourlyRateMinor(
  row: AssignmentRowForHoursMonetary,
  _primaryCurrency: string,
  systemMap: Map<string, ProjectCostForecastAssignmentRateMappingRow>,
  defaultRow: ProjectCostForecastAssignmentRateMappingRow | null
): HourlyRateMinorOutcome {
  const tryMapping = (r: ProjectCostForecastAssignmentRateMappingRow | undefined): HourlyRateMinorOutcome | null => {
    if (!r || r.rate_per_hour_minor == null) return null;
    return { tag: "resolved", currency_code: r.currency_code, rate_per_hour_minor: r.rate_per_hour_minor };
  };

  if (row.type_kind === "SYSTEM" && row.system_type_id != null) {
    const sys = systemMap.get(row.system_type_id);
    const hit = tryMapping(sys);
    if (hit != null) return hit;
  }

  const defHit = tryMapping(defaultRow ?? undefined);
  if (defHit != null) return defHit;

  return { tag: "no_hourly_rate" };
}

export function buildPlanningHoursMonetaryResolution(
  row: AssignmentRowForHoursMonetary,
  primaryCurrency: string,
  systemMap: Map<string, ProjectCostForecastAssignmentRateMappingRow>,
  defaultRow: ProjectCostForecastAssignmentRateMappingRow | null
): PlanningHoursMonetaryResolution {
  if (row.hours_resolution.kind === "uncovered") {
    return { kind: "skipped_hours_uncovered" };
  }

  const rateOut = resolveAssignmentCellToHourlyRateMinor(row, primaryCurrency, systemMap, defaultRow);
  if (rateOut.tag === "no_hourly_rate") {
    return { kind: "monetary_uncovered", reason: "no_mapping_hourly_rate" };
  }

  const hours = row.hours_resolution.hours;
  const cell_minor = multiplyResolvedHoursByRateMinor(hours, rateOut.rate_per_hour_minor);
  return {
    kind: "monetary_resolved",
    currency_code: rateOut.currency_code,
    rate_per_hour_minor: rateOut.rate_per_hour_minor,
    cell_minor,
  };
}

