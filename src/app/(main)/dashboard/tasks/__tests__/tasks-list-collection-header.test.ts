import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const clientSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../TasksListClient.tsx"),
  "utf8",
);
const headerSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../../../../../components/ui/list-browse-page-header.tsx"),
  "utf8",
);

describe("TasksListClient collection hub header", () => {
  it("legt die Aufgaben-Toolbar in der Seite ab, wenn die Liste in einer Sammlung hängt", () => {
    expect(headerSource).toMatch(/placement\?: "header" \| "content"/);
    expect(clientSource).toMatch(/placement=\{scope\?\.collectionId \? "content" : "header"\}/);
    expect(clientSource).toMatch(/showTitle=\{!scope\?\.collectionId\}/);
    expect(clientSource).toMatch(/useProjectDetailFolderToolbarOptional/);
    expect(clientSource).toMatch(/inFolderRow \? \(/);
    expect(clientSource).toMatch(
      /<ProjectDetailFolderToolbar>\{taskViewTools\}<\/ProjectDetailFolderToolbar>/,
    );
    expect(clientSource).toMatch(/toolbarEnd=\{taskViewTools\}/);
  });

  it("hat keine Zeitschienen-Ansicht — die sitzt bei den Projekt-Meilensteinen", () => {
    expect(clientSource).not.toMatch(/dashboard\.tasks\.view\.timeline/);
    expect(clientSource).not.toMatch(/TasksTimelineView/);
    expect(clientSource).not.toMatch(/scope\?\.timeline/);
    expect(clientSource).not.toContain('"timeline"');
  });

  it("erzwingt auf dem Phone Kanban und blendet Liste/Kalender-Umschalter aus", () => {
    expect(clientSource).toContain('isMobile ? "kanban" : view');
    expect(clientSource).toMatch(/isMobile \? null : \(\s*<ButtonGroup>/);
    expect(clientSource).toContain("displayView === \"list\"");
    expect(clientSource).toContain("displayView === \"calendar\"");
  });
});
