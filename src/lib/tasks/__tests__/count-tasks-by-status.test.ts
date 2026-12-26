import { describe, expect, it } from "vitest";
import { TENANT_TASK_STATUS_SEED } from "../tenant-task-status-catalog";
import {
  countTasksByStatus,
  formatOptionLabelWithCount,
  withFilterCounts,
} from "../count-tasks-by-status";

describe("countTasksByStatus", () => {
  it("zählt Aufgaben je Status und füllt den Katalog mit 0", () => {
    const counts = countTasksByStatus(
      [
        { status: "open" },
        { status: "open" },
        { status: "in_progress" },
        { status: "done" },
      ],
      TENANT_TASK_STATUS_SEED,
    );

    expect(counts.open).toBe(2);
    expect(counts.in_progress).toBe(1);
    expect(counts.done).toBe(1);
    expect(counts.question).toBe(0);
    expect(counts.waiting).toBe(0);
    expect(counts.deferred).toBe(0);
    expect(counts.cancelled).toBe(0);
  });
});

describe("formatOptionLabelWithCount", () => {
  it("hängt die Zahl in Klammern an", () => {
    expect(formatOptionLabelWithCount("Offen", 4)).toBe("Offen (4)");
  });
});

describe("withFilterCounts", () => {
  it("setzt Alle auf die Summe und Status auf die Einzelzahl", () => {
    const options = withFilterCounts(
      [
        { value: "", label: "Alle" },
        { value: "open", label: "Offen" },
        { value: "done", label: "Erledigt" },
      ],
      { open: 2, done: 1 },
      3,
    );

    expect(options).toEqual([
      { value: "", label: "Alle", count: 3 },
      { value: "open", label: "Offen", count: 2 },
      { value: "done", label: "Erledigt", count: 1 },
    ]);
  });
});
