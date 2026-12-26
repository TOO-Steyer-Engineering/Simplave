import { describe, expect, it } from "vitest";

import { buildPunchHistory } from "@/lib/hr/punch-history";

const seg = (date: string, from: string, to: string | null, type = "PROJECT", project: string | null = "p1") => ({
  segment_type: type,
  project_id: project,
  work_date: date,
  started_at: new Date(`${date}T${from}:00`).toISOString(),
  ended_at: to ? new Date(`${date}T${to}:00`).toISOString() : null,
});

describe("buildPunchHistory", () => {
  it("gruppiert nach KW mit Summe, Pausen zählen nicht", () => {
    const weeks = buildPunchHistory(
      [
        seg("2026-12-07", "08:00", "12:00"),
        seg("2026-12-07", "12:00", "12:30", "BREAK", null),
        seg("2026-12-07", "12:30", "16:30", "INTERNAL", null),
        seg("2026-12-14", "07:00", "15:00"),
      ],
      (id) => (id === "p1" ? "001 · Cashcommit" : id),
    );
    expect(weeks.map((w) => [w.isoWeek, w.hours])).toEqual([
      [51, 8],
      [50, 8],
    ]);
    const day = weeks[1]!.days[0]!;
    expect(day).toMatchObject({ date: "2026-12-07", start: "08:00", end: "16:30", projects: ["001 · Cashcommit"] });
  });

  it("zählt einen laufenden Abschnitt bis jetzt", () => {
    const now = Date.parse(new Date("2026-12-15T10:00:00").toISOString());
    const weeks = buildPunchHistory([seg("2026-12-15", "08:00", null)], () => "P", now);
    expect(weeks[0]!.hours).toBe(2);
  });
});
