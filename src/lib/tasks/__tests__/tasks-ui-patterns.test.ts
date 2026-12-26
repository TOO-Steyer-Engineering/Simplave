import { describe, expect, it } from "vitest";
import { TASKS_LIST_COL_MIN_WIDTHS, TASKS_LIST_COL_WIDTHS } from "@/lib/tasks/tasks-ui-patterns";

describe("Aufgabenlisten-Spalten", () => {
  it("lässt Beginn und Fälligkeit breit genug für DatePicker und deutsche Köpfe", () => {
    expect(TASKS_LIST_COL_WIDTHS.start).toBeGreaterThanOrEqual(148);
    expect(TASKS_LIST_COL_WIDTHS.due).toBeGreaterThanOrEqual(148);
    expect(TASKS_LIST_COL_MIN_WIDTHS.start).toBeGreaterThanOrEqual(120);
    expect(TASKS_LIST_COL_MIN_WIDTHS.due).toBeGreaterThanOrEqual(120);
  });

  it("hält die Dateien-Spalte schmal, weil nur ein Icon steht", () => {
    expect(TASKS_LIST_COL_WIDTHS.files).toBeLessThanOrEqual(72);
  });
});
