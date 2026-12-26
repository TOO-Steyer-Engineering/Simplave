/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "src/app/(main)/dashboard/planning/calendar");

describe("planning calendar work lines", () => {
  it("lädt sichtbare Positionen und speichert die FK", () => {
    const load = readFileSync(join(dir, "planning-calendar-load.ts"), "utf8");
    const actions = readFileSync(join(dir, "actions.ts"), "utf8");
    const dialog = readFileSync(join(dir, "EntryDialog.tsx"), "utf8");
    const client = readFileSync(join(dir, "PlanningSchedulerClient.tsx"), "utf8");
    expect(load).toContain("project_work_lines");
    expect(load).toContain("is_visible_to_crew");
    expect(actions).toContain("project_work_line_id");
    expect(actions).toContain("assertWorkLineBookable");
    expect(dialog).toContain("calendar.entryDialog.workLine");
    expect(client).toContain("set-work-line");
    expect(client).toContain("projectWorkLineId");
  });
});
