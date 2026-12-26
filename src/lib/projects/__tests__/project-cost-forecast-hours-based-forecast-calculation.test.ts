import { describe, expect, it } from "vitest";
import {
  buildHoursBasedForecastCalculation,
  buildPlanningHoursForecastSummaryFromAssignments,
} from "@/lib/projects/project-cost-forecast-hours-based-forecast-calculation";
import { planningAssignmentRow } from "@/lib/projects/__tests__/project-cost-forecast-input-context-fixture";

describe("PLCA1 P4 — hours-based forecast calculation (PCAF_HOURS_P4)", () => {
  it("aggregates resolved hours; uncovered cells add 0 hours", () => {
    const rows = [
      planningAssignmentRow({
        planning_entry_id: "a",
        work_date: "2026-01-01",
        employee_id: "e1",
        employee_label: "A",
        type_kind: "SYSTEM",
        system_type_id: null,
        custom_type_id: null,
        planning_type_label: "T",
        note: null,
        planned_hours: 2,
      }),
      planningAssignmentRow({
        planning_entry_id: "b",
        work_date: "2026-01-02",
        employee_id: "e1",
        employee_label: "A",
        type_kind: "SYSTEM",
        system_type_id: null,
        custom_type_id: null,
        planning_type_label: "T",
        note: null,
        planned_hours: null,
        type_default_hours: null,
      }),
    ];
    const r = buildHoursBasedForecastCalculation(rows);
    expect(r.foundation_id).toBe("PCAF_HOURS_P4");
    expect(r.quantity_unit).toBe("resolved_planning_hours");
    expect(r.total_resolved_hours).toBe(2);
    expect(r.coverage.total_assignment_cells).toBe(2);
    expect(r.coverage.resolved_cell_count).toBe(1);
    expect(r.coverage.uncovered_cell_count).toBe(1);
    expect(r.coverage.resolved_from_planned_hours_count).toBe(1);
    expect(r.coverage.resolved_from_type_default_hours_count).toBe(0);
  });

  it("uses type default when planned_hours missing (order: planned before default)", () => {
    const rows = [
      planningAssignmentRow({
        planning_entry_id: "a",
        work_date: "2026-01-01",
        employee_id: "e1",
        employee_label: "A",
        type_kind: "SYSTEM",
        system_type_id: null,
        custom_type_id: null,
        planning_type_label: "T",
        note: null,
        planned_hours: null,
        type_default_hours: 7.5,
      }),
    ];
    const r = buildHoursBasedForecastCalculation(rows);
    expect(r.total_resolved_hours).toBe(7.5);
    expect(r.coverage.resolved_from_type_default_hours_count).toBe(1);
    expect(r.coverage.resolved_from_planned_hours_count).toBe(0);
  });

  it("summary helper matches calculation totals", () => {
    const rows = [
      planningAssignmentRow({
        planning_entry_id: "a",
        work_date: "2026-01-01",
        employee_id: "e1",
        employee_label: "A",
        type_kind: "SYSTEM",
        system_type_id: null,
        custom_type_id: null,
        planning_type_label: "T",
        note: null,
        planned_hours: 1,
      }),
    ];
    const s = buildPlanningHoursForecastSummaryFromAssignments(rows);
    const c = buildHoursBasedForecastCalculation(rows);
    expect(s.total_resolved_hours).toBe(c.total_resolved_hours);
    expect(s.resolved_cell_count).toBe(c.coverage.resolved_cell_count);
  });
});
