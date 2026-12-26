/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("Notes collapse toolbar row", () => {
  it("ersetzt die Collapse-Zeilen durch den Ordner-Explorer mit Bereichsnamen", () => {
    // Die einklappbaren Spalten (Meine Notizen / Verknüpft mit) sind im
    // NotesFolderExplorer aufgegangen; Bereiche erscheinen dort als Einträge.
    const client = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/notes/NotesClient.tsx"),
      "utf8",
    );
    const explorer = readFileSync(
      join(process.cwd(), "src/components/notes/NotesFolderExplorer.tsx"),
      "utf8",
    );
    expect(client).toContain("<NotesFolderExplorer");
    expect(client).not.toContain("notes.layout.collapseList");
    expect(explorer).toContain('t("notes.tree.personalRoot")');
    expect(explorer).toContain('t("notes.tree.companyRoot")');
  });

  it("nutzt NotesLinkToolbarButton statt ShellHeaderInset im Phone-Dock", () => {
    const bar = readFileSync(
      join(process.cwd(), "src/components/notes/FolderLinksBar.tsx"),
      "utf8",
    );
    expect(bar).toContain("NotesLinkToolbarButton");
    expect(bar).not.toContain("NotesHeaderLinkAction");
    expect(bar).not.toContain("ShellHeaderInset");
  });
});
