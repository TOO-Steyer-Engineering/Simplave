import { describe, expect, it } from "vitest";

import { suggestEntry, type EntryPattern } from "@/lib/hr/entry-patterns";

const site = (start: string, end: string, breakMinutes = 30): EntryPattern => ({
  projectId: "p1",
  start,
  end,
  breakMinutes,
});
const office = (start: string, end: string, breakMinutes = 45): EntryPattern => ({
  projectId: null,
  start,
  end,
  breakMinutes,
});

describe("suggestEntry", () => {
  it("nimmt die übliche Zeit des Projekts, nicht die des Büros", () => {
    const history = [office("08:00", "16:30"), site("06:00", "18:00"), site("06:15", "18:15"), site("06:00", "18:00")];
    expect(suggestEntry("p1", history, [])).toEqual({ start: "06:00", end: "18:00", breakMinutes: 30 });
    expect(suggestEntry(null, history, [])).toEqual({ start: "08:00", end: "16:30", breakMinutes: 45 });
  });

  it("bei Gleichstand gewinnt der jüngste Eintrag", () => {
    expect(suggestEntry("p1", [site("06:15", "17:45"), site("06:00", "18:00")], []).start).toBe("06:15");
  });

  it("ohne Einträge zum Projekt: aus allen, sonst Standard", () => {
    expect(suggestEntry("p2", [site("06:00", "18:00")], []).start).toBe("06:00");
    expect(suggestEntry("p2", [], []).start).toBe("07:00");
  });
});
