/**
 * PLCA1 P5 — Reporting-Vertrag: aggregierte Stunden-Kennzahlen müssen exakt der
 * kanonischen PCAF_HOURS_P4-Berechnung aus denselben Zuweisungszeilen entsprechen.
 *
 * @see docs/projects/PLCA1_P5_PROJECTS_HOURS_REPORTING_AND_OPEN_POINTS.md
 */

import type { PlanningAssignmentInputRow, PlanningHoursForecastSummary } from "@/lib/projects/project-cost-forecast-input-read-model";
import { buildPlanningHoursForecastSummaryFromAssignments } from "@/lib/projects/project-cost-forecast-hours-based-forecast-calculation";

export function planningHoursForecastSummaryMatchesPcafHoursP4(
  assignments: readonly PlanningAssignmentInputRow[],
  summary: PlanningHoursForecastSummary
): boolean {
  const s = buildPlanningHoursForecastSummaryFromAssignments(assignments);
  return (
    s.total_assignment_cells === summary.total_assignment_cells &&
    s.resolved_cell_count === summary.resolved_cell_count &&
    s.uncovered_cell_count === summary.uncovered_cell_count &&
    s.total_resolved_hours === summary.total_resolved_hours &&
    s.resolved_from_planned_hours_count === summary.resolved_from_planned_hours_count &&
    s.resolved_from_type_default_hours_count === summary.resolved_from_type_default_hours_count
  );
}
