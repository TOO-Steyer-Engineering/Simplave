import { describe, expect, it } from "vitest";

import type { TimesheetDayGroup, TimesheetLine } from "@/lib/self-service/timesheet-types";
import {
  formatCompactDay,
  formatWeekRange,
  groupDaysByIsoWeek,
} from "@/lib/self-service/timesheet-weeks";

function day(workDate: string, ...hours: number[]): TimesheetDayGroup {
  const lines = hours.map(
    (h, i) => ({ id: `${workDate}-${i}`, netHours: h, running: false }) as unknown as TimesheetLine,
  );
  return {
    workDate,
    customers: [
      { customerId: "c", customerName: "K", isInternal: false, projects: [{ projectId: "p", projectLabel: "P", lines }] },
    ],
  };
}

describe("groupDaysByIsoWeek", () => {
  it("fasst Tage je KW zusammen und summiert die Stunden", () => {
    const weeks = groupDaysByIsoWeek([
      day("2026-12-21", 11.5),
      day("2026-12-16", 10.5),
      day("2026-12-17", 8.75),
      day("2026-12-20", 11.5, 0.5),
    ]);
    expect(weeks.map((w) => [w.isoWeek, w.from, w.to, w.hours])).toEqual([
      [51, "2026-12-16", "2026-12-20", 31.25],
      [52, "2026-12-21", "2026-12-21", 11.5],
    ]);
  });
});

describe("Datumsformat", () => {
  it("kompakter Tag und Wochenbereich", () => {
    expect(formatCompactDay("2026-12-16", "de-DE")).toBe("Mi 16.12.");
    expect(formatWeekRange("2026-12-14", "2026-12-20")).toBe("14.–20.12.");
    expect(formatWeekRange("2026-12-28", "2027-01-03")).toBe("28.12.–03.01.");
  });
});
