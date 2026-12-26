/**
 * PLCA1 P4 — Stundenbasierte Forecast-Rechenschicht (getrennt von PCAF2-Tageszellen).
 *
 * Mengeneinheit: explizit aufgelöste Planungsstunden pro Zuweisungszeile
 * (`planned_hours` → `type_default_hours` → uncovered). Keine implizite Tages-Stunden-Heuristik.
 *
 * @see docs/projects/PLCA1_P4_HOURS_FORECAST_LAYER_AND_OPEN_POINTS_CLOSEOUT.md
 */

import type { PlanningAssignmentInputRow, PlanningHoursForecastSummary } from "@/lib/projects/project-cost-forecast-input-read-model";

export type HoursBasedForecastCalculationResult = {
  foundation_id: "PCAF_HOURS_P4";
  quantity_unit: "resolved_planning_hours";
  /** Summe der aufgelösten Stunden über alle Zuweisungszellen; uncovered zählt 0. */
  total_resolved_hours: number;
  coverage: {
    total_assignment_cells: number;
    resolved_cell_count: number;
    uncovered_cell_count: number;
    resolved_from_planned_hours_count: number;
    resolved_from_type_default_hours_count: number;
  };
};

export function buildPlanningHoursForecastSummaryFromAssignments(
  assignments: readonly PlanningAssignmentInputRow[]
): PlanningHoursForecastSummary {
  let resolved_cell_count = 0;
  let uncovered_cell_count = 0;
  let total_resolved_hours = 0;
  let resolved_from_planned_hours_count = 0;
  let resolved_from_type_default_hours_count = 0;

  for (const row of assignments) {
    const hr = row.hours_resolution;
    if (hr.kind === "uncovered") {
      uncovered_cell_count += 1;
      continue;
    }
    resolved_cell_count += 1;
    total_resolved_hours += hr.hours;
    if (hr.source === "planned_hours") {
      resolved_from_planned_hours_count += 1;
    } else {
      resolved_from_type_default_hours_count += 1;
    }
  }

  return {
    total_assignment_cells: assignments.length,
    resolved_cell_count,
    uncovered_cell_count,
    total_resolved_hours,
    resolved_from_planned_hours_count,
    resolved_from_type_default_hours_count,
  };
}

export function buildHoursBasedForecastCalculation(
  assignments: readonly PlanningAssignmentInputRow[]
): HoursBasedForecastCalculationResult {
  const s = buildPlanningHoursForecastSummaryFromAssignments(assignments);
  return {
    foundation_id: "PCAF_HOURS_P4",
    quantity_unit: "resolved_planning_hours",
    total_resolved_hours: s.total_resolved_hours,
    coverage: {
      total_assignment_cells: s.total_assignment_cells,
      resolved_cell_count: s.resolved_cell_count,
      uncovered_cell_count: s.uncovered_cell_count,
      resolved_from_planned_hours_count: s.resolved_from_planned_hours_count,
      resolved_from_type_default_hours_count: s.resolved_from_type_default_hours_count,
    },
  };
}
