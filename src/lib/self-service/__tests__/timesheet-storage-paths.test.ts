import { describe, expect, it } from "vitest";
import { timesheetObjectPrefix } from "@/lib/self-service/timesheet-storage-paths";

describe("timesheetObjectPrefix", () => {
  it("padet Monat auf zwei Stellen", () => {
    expect(timesheetObjectPrefix("t1", "e1", "c1", 2026, 3)).toBe(
      "t1/e1/c1/2026-03",
    );
    expect(timesheetObjectPrefix("t1", "e1", "c1", 2026, 12)).toBe(
      "t1/e1/c1/2026-12",
    );
  });

  it("nutzt __month__ als scopeKey für Monats-Belege", () => {
    expect(timesheetObjectPrefix("t1", "e1", "__month__", 2026, 9)).toBe(
      "t1/e1/__month__/2026-09",
    );
  });
});
