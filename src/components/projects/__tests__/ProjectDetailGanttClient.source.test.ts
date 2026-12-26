/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(process.cwd(), "src/components/projects/ProjectDetailGanttClient.tsx"),
  "utf8",
);

describe("ProjectDetailGanttClient chrome", () => {
  it("entfernt die Hub-Link-Leiste und füllt die Zeitschiene nach oben", () => {
    expect(src).not.toMatch(/projectPlan\.detailGantt\.activeProjects/);
    expect(src).not.toMatch(/projectPlan\.detailGantt\.portfolioTimeline/);
    expect(src).not.toMatch(/projectPlan\.detailGantt\.openTasks/);
    expect(src).not.toMatch(/flex flex-wrap items-center gap-2/);
    expect(src).not.toMatch(/className="flex min-h-0 flex-1 flex-col gap-3"/);
  });

  it("bietet Rechtsklick zum Anlegen eines Meilensteins", () => {
    expect(src).toMatch(/AppContextMenuSurface/);
    expect(src).toContain('id: "new-milestone"');
    expect(src).toMatch(/projectPlan\.detailGantt\.createMilestone/);
    expect(src).toMatch(/createProjectMilestone/);
    expect(src).toMatch(/workLineIds: selectedWorkLineIds/);
    expect(src).toMatch(/projectPlan\.detailGantt\.workLines/);
  });

  it("öffnet Meilenstein anlegen als rechte Leiste wie Aufgaben", () => {
    expect(src).toContain("CreateSideSheet");
    expect(src).toContain("SheetHeader");
    expect(src).toContain("SheetFooter");
    expect(src).toContain('inset="sheet"');
    expect(src).not.toContain("formDialogContentClass");
    expect(src).not.toContain("DialogContent");
  });
});
