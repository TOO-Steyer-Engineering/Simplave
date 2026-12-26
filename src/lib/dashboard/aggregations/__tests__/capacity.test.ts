import { describe, expect, it } from "vitest";
import { aggregateHoursByProject, currentIsoWeekRange } from "@/lib/dashboard/aggregations/capacity";

describe("aggregateHoursByProject", () => {
  it("sums worked hours per project and labels by project name", () => {
    const segments = aggregateHoursByProject(
      [
        { project_id: "p1", worked_hours: 2 },
        { project_id: "p1", worked_hours: 3 },
        { project_id: "p2", worked_hours: 4 },
      ],
      [
        { id: "p1", name: "Alpha" },
        { id: "p2", name: "Beta" },
      ]
    );
    expect(segments).toEqual([
      { label: "Alpha", value: 5 },
      { label: "Beta", value: 4 },
    ]);
  });

  it("ignores entries without a matching project", () => {
    const segments = aggregateHoursByProject(
      [{ project_id: "gone", worked_hours: 9 }],
      [{ id: "p1", name: "Alpha" }]
    );
    expect(segments).toEqual([]);
  });
});

describe("currentIsoWeekRange", () => {
  it("returns Monday..Sunday for a mid-week date", () => {
    const { start, end } = currentIsoWeekRange(new Date("2026-07-15T12:00:00Z")); // Wed
    expect(start).toBe("2026-07-13"); // Monday
    expect(end).toBe("2026-07-19"); // Sunday
  });
});
