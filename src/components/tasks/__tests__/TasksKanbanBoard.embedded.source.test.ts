/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(process.cwd(), "src/components/tasks/TasksKanbanBoard.tsx"),
  "utf8",
);

describe("TasksKanbanBoard embedded chrome", () => {
  it("clippt die erste Spalte nicht durch horizontalen Negativ-Margin", () => {
    expect(src).toMatch(
      /showLink\s*\?\s*OVERVIEW_PANEL_SURFACE_CLASS\s*:\s*"-mb-4"/,
    );
    expect(src).not.toMatch(/showLink\s*\?\s*OVERVIEW_PANEL_SURFACE_CLASS\s*:\s*"-mx-4/);
  });
});
