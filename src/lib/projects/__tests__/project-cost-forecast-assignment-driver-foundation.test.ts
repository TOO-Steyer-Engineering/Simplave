import { describe, expect, it } from "vitest";
import {
  aggregateAssignmentVolumeByPlanningType,
  ASSIGNMENT_DRIVER_STATIC_ROWS,
  buildAssignmentDriverFoundation,
} from "../project-cost-forecast-assignment-driver-foundation";
import { inputContextFixture, planningAssignmentRow } from "@/lib/projects/__tests__/project-cost-forecast-input-context-fixture";

const emptyInputCtx = inputContextFixture;

describe("aggregateAssignmentVolumeByPlanningType", () => {
  it("gruppiert nach Planungstyp-Label und zählt Einträge", () => {
    const vol = aggregateAssignmentVolumeByPlanningType([
      planningAssignmentRow({
        planning_entry_id: "a",
        work_date: "2026-01-01",
        employee_id: "e1",
        employee_label: "A",
        type_kind: "SYSTEM",
        system_type_id: null,
        custom_type_id: null,
        planning_type_label: "Office",
        note: null,
      }),
      planningAssignmentRow({
        planning_entry_id: "b",
        work_date: "2026-01-02",
        employee_id: "e2",
        employee_label: "B",
        type_kind: "SYSTEM",
        system_type_id: null,
        custom_type_id: null,
        planning_type_label: "Office",
        note: null,
      }),
      planningAssignmentRow({
        planning_entry_id: "c",
        work_date: "2026-01-03",
        employee_id: "e1",
        employee_label: "A",
        type_kind: "SYSTEM",
        system_type_id: null,
        custom_type_id: null,
        planning_type_label: "Vacation",
        note: null,
      }),
    ]);
    const office = vol.find((v) => v.label === "Office");
    const vac = vol.find((v) => v.label === "Vacation");
    expect(office?.entry_count).toBe(2);
    expect(vac?.entry_count).toBe(1);
  });
});

describe("buildAssignmentDriverFoundation", () => {
  it("liefert Klassifikation-only und statische Zeilen", () => {
    const f = buildAssignmentDriverFoundation(emptyInputCtx(), false);
    expect(f.calculation_mode).toBe("classification_only");
    expect(f.static_rows.length).toBe(ASSIGNMENT_DRIVER_STATIC_ROWS.length);
    expect(f.static_rows.find((r) => r.id === "fpbf_project")?.tier).toBe("partial");
  });
});
