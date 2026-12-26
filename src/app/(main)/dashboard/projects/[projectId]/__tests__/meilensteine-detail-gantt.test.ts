import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const pageSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../page.tsx"),
  "utf8",
);

describe("Project MeilensteinePanel detail gantt", () => {
  it("ersetzt den Coming-Soon-Platzhalter durch die Detail-Gantt-Ansicht", () => {
    const panelMatch = pageSource.match(
      /async function MeilensteinePanel[\s\S]*?\nasync function /,
    );
    expect(panelMatch?.[0]).toBeTruthy();
    expect(panelMatch![0]).toMatch(/ProjectDetailGanttClient/);
    expect(panelMatch![0]).not.toMatch(/common\.comingSoon/);
    expect(pageSource).toMatch(/MeilensteinePanel\(\{ projectId \}/);
  });

  it("lässt die Zeitschiene direkt unter der Ordnerzeile starten", () => {
    const panelMatch = pageSource.match(
      /async function MeilensteinePanel[\s\S]*?\nasync function /,
    );
    expect(panelMatch![0]).not.toMatch(/ShellPageTitle/);
    expect(panelMatch![0]).toMatch(/flex min-h-0 flex-1 flex-col(?! gap)/);
  });
});

describe("AufgabenPanel ohne Zeitschienen-Ansicht", () => {
  it("reicht keine Timeline-Scope an TasksListClient — Zeitschiene gehört zu Meilensteine", () => {
    const panelMatch = pageSource.match(
      /async function AufgabenPanel[\s\S]*?\nasync function /,
    );
    expect(panelMatch?.[0]).toBeTruthy();
    expect(panelMatch![0]).not.toMatch(/timeline:/);
    expect(panelMatch![0]).not.toMatch(/actual_start_date/);
  });
});
