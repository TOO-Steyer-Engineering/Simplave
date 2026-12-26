import { describe, expect, it } from "vitest";
import { clampRangeToDays } from "../project-cost-forecast-input-read-model";

describe("PLCA-RANGE — Planungsblock zu Tageszellen", () => {
  it("3-Tage-Block ergibt 3 Tageszeilen", () => {
    expect(clampRangeToDays("2026-02-02", "2026-02-04", "2026-01-01", "2026-12-31")).toEqual([
      "2026-02-02",
      "2026-02-03",
      "2026-02-04",
    ]);
  });

  it("Single-day-Block ergibt genau einen Tag", () => {
    expect(clampRangeToDays("2026-02-02", "2026-02-02", "2026-01-01", "2026-12-31")).toEqual(["2026-02-02"]);
  });

  it("klemmt auf das Forecast-Fenster", () => {
    expect(clampRangeToDays("2026-01-30", "2026-02-03", "2026-02-01", "2026-02-02")).toEqual([
      "2026-02-01",
      "2026-02-02",
    ]);
  });

  it("Block komplett außerhalb des Fensters ergibt keine Tage", () => {
    expect(clampRangeToDays("2026-03-01", "2026-03-05", "2026-01-01", "2026-02-28")).toEqual([]);
  });

  it("überspannt einen Monatswechsel korrekt", () => {
    expect(clampRangeToDays("2026-01-30", "2026-02-02", "2026-01-01", "2026-12-31")).toEqual([
      "2026-01-30",
      "2026-01-31",
      "2026-02-01",
      "2026-02-02",
    ]);
  });
});
