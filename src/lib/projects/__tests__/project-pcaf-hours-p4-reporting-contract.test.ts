import { describe, expect, it } from "vitest";
import type { PlanningAssignmentInputRow } from "../project-cost-forecast-input-read-model";
import { planningHoursForecastSummaryMatchesPcafHoursP4 } from "../project-pcaf-hours-p4-reporting-contract";
import { buildPlanningHoursForecastSummaryFromAssignments } from "../project-cost-forecast-hours-based-forecast-calculation";
import { planningAssignmentRow } from "./project-cost-forecast-input-context-fixture";

let seq = 0;
function row(overrides: Partial<Omit<PlanningAssignmentInputRow, "hours_resolution" | "hours_monetary_resolution">> = {}) {
  seq += 1;
  return planningAssignmentRow({
    work_date: "2026-01-01",
    employee_id: "e1",
    employee_label: "A",
    type_kind: "SYSTEM",
    system_type_id: null,
    custom_type_id: null,
    planning_type_label: "T",
    note: null,
    ...overrides,
    planning_entry_id: `00000000-0000-4000-8000-${String(1000 + seq).padStart(12, "0")}`,
  });
}

describe("PLCA1 P5 — PCAF_HOURS_P4 reporting contract", () => {
  it("matches read-model summary when derived from the same assignments", () => {
    const assignments = [
      row({ planned_hours: 2, type_default_hours: 8 }),
      row({ planned_hours: null, type_default_hours: 4 }),
      row({ planned_hours: null, type_default_hours: null }),
    ];
    const summary = buildPlanningHoursForecastSummaryFromAssignments(assignments);
    expect(planningHoursForecastSummaryMatchesPcafHoursP4(assignments, summary)).toBe(true);
  });

  it("rejects tampered summary (no false precision)", () => {
    const assignments = [row({ planned_hours: 1, type_default_hours: null })];
    const summary = buildPlanningHoursForecastSummaryFromAssignments(assignments);
    const bad = { ...summary, total_resolved_hours: summary.total_resolved_hours + 100 };
    expect(planningHoursForecastSummaryMatchesPcafHoursP4(assignments, bad)).toBe(false);
  });
});
