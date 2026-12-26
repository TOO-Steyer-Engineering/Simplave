import { describe, expect, it } from "vitest";
import { groupTimeEntriesByIsoWeek } from "../group-time-entries-by-iso-week";

describe("groupTimeEntriesByIsoWeek", () => {
  it("groups consecutive entries by ISO week and sums hours", () => {
    const groups = groupTimeEntriesByIsoWeek([
      { id: "a", entry_date: "2026-08-04", worked_hours: 10 },
      { id: "b", entry_date: "2026-08-03", worked_hours: 4 },
      { id: "c", entry_date: "2026-07-31", worked_hours: 8 },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ isoWeek: 32, isoWeekYear: 2026, hours: 14 });
    expect(groups[0].entries.map((e) => e.id)).toEqual(["a", "b"]);
    expect(groups[1]).toMatchObject({ isoWeek: 31, isoWeekYear: 2026, hours: 8 });
    expect(groups[1].entries.map((e) => e.id)).toEqual(["c"]);
  });
});
