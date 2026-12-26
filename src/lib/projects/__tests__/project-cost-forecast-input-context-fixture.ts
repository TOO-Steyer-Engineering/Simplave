import { resolvePlanningHoursForForecast } from "@/lib/planning/planning-hours-resolution";
import type {
  PlanningAssignmentInputRow,
  PlanningHoursForecastSummary,
  ProjectCostForecastInputContext,
} from "@/lib/projects/project-cost-forecast-input-read-model";
import { buildPlanningHoursForecastSummaryFromAssignments } from "@/lib/projects/project-cost-forecast-hours-based-forecast-calculation";
import {
  buildPlanningHoursMonetaryResolution,
  type PlanningHoursMonetaryResolution,
} from "@/lib/projects/project-cost-forecast-hours-monetary-resolution";

export const ZERO_HOURS_SUMMARY: PlanningHoursForecastSummary = {
  total_assignment_cells: 0,
  resolved_cell_count: 0,
  uncovered_cell_count: 0,
  total_resolved_hours: 0,
  resolved_from_planned_hours_count: 0,
  resolved_from_type_default_hours_count: 0,
};

export function planningAssignmentRow(
  o: Omit<
    PlanningAssignmentInputRow,
    "planned_hours" | "type_default_hours" | "hours_resolution" | "hours_monetary_resolution"
  > & {
    planned_hours?: number | null;
    type_default_hours?: number | null;
    hours_monetary_resolution?: PlanningHoursMonetaryResolution;
  }
): PlanningAssignmentInputRow {
  const planned_hours = o.planned_hours ?? null;
  const type_default_hours = o.type_default_hours ?? null;
  const { planned_hours: _ph, type_default_hours: _td, hours_monetary_resolution: _hm, ...rest } = o;
  const base = {
    ...rest,
    planned_hours,
    type_default_hours,
    hours_resolution: resolvePlanningHoursForForecast({ plannedHours: planned_hours, typeDefaultHours: type_default_hours }),
  };
  return {
    ...base,
    hours_monetary_resolution:
      o.hours_monetary_resolution ??
      buildPlanningHoursMonetaryResolution(base, "EUR", new Map(), null),
  };
}

export function inputContextFixture(
  overrides: Partial<ProjectCostForecastInputContext> = {}
): ProjectCostForecastInputContext {
  const planning_assignments = overrides.planning_assignments ?? [];
  const entryCount = overrides.planning_entry_count ?? planning_assignments.length;
  const summary =
    overrides.planning_hours_forecast_summary ??
    (planning_assignments.length === 0
      ? ZERO_HOURS_SUMMARY
      : buildPlanningHoursForecastSummaryFromAssignments(planning_assignments));

  return {
    date_from: overrides.date_from ?? "2026-01-01",
    date_to: overrides.date_to ?? "2026-01-31",
    planning_assignments,
    planning_entry_count: entryCount,
    distinct_day_count: overrides.distinct_day_count ?? 0,
    distinct_employee_assignee_count: overrides.distinct_employee_assignee_count ?? 0,
    project_members: overrides.project_members ?? [],
    cost_centers_from_plan_lines: overrides.cost_centers_from_plan_lines ?? [],
    cost_center_context_mode: overrides.cost_center_context_mode ?? "no_scenario",
    planning_hours_forecast_summary: summary,
    load_error: overrides.load_error ?? null,
  };
}
