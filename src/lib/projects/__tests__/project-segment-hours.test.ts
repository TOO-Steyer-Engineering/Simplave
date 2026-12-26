import { describe, expect, it } from "vitest";

import { mergeProjectHours, projectSegmentsToRows } from "@/lib/projects/project-segment-hours";

const seg = (employee_id: string, work_date: string, from: string, to: string | null) => ({
  employee_id,
  work_date,
  started_at: new Date(`${work_date}T${from}:00`).toISOString(),
  ended_at: to ? new Date(`${work_date}T${to}:00`).toISOString() : null,
});

describe("projectSegmentsToRows", () => {
  it("fasst Abschnitte je Mitarbeiter und Tag zusammen", () => {
    const rows = projectSegmentsToRows([
      seg("e1", "2026-12-14", "08:00", "12:00"),
      seg("e1", "2026-12-14", "12:30", "17:00"),
      seg("e2", "2026-12-14", "09:00", "10:00"),
    ]);
    const e1 = rows.find((r) => r.employee_id === "e1")!;
    expect(e1.start_time).toBe("08:00");
    expect(e1.end_time).toBe("17:00");
    expect(e1.worked_hours).toBe(8.5);
    expect(e1.break_minutes).toBe(30);
    expect(rows).toHaveLength(2);
  });

  it("lässt laufende Abschnitte weg", () => {
    expect(projectSegmentsToRows([seg("e1", "2026-12-14", "08:00", null)])).toEqual([]);
  });
});

describe("mergeProjectHours", () => {
  it("bevorzugt direkte Projektbuchungen und sortiert neueste zuerst", () => {
    const segments = projectSegmentsToRows([
      seg("e1", "2026-12-14", "08:00", "10:00"),
      seg("e1", "2026-12-15", "08:00", "09:00"),
    ]);
    const merged = mergeProjectHours(
      [
        {
          id: "x",
          employee_id: "e1",
          entry_date: "2026-12-14",
          start_time: "07:00",
          end_time: "15:00",
          break_minutes: 30,
          worked_hours: 7.5,
          description: null,
        },
      ],
      segments,
    );
    expect(merged.map((r) => r.id)).toEqual(["seg:e1:2026-12-15", "x"]);
  });
});
