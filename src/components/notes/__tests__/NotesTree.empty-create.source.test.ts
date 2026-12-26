/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("NotesTree empty-area create", () => {
  it("bietet Neuer Ordner per Rechtsklick auf Personal-/Unternehmen-Bereich", () => {
    const src = readFileSync(
      join(process.cwd(), "src/components/notes/NotesTree.tsx"),
      "utf8",
    );
    expect(src).toContain('id: `new-folder-${scope}`');
    expect(src).toContain("notes.tree.newFolder");
    expect(src).toContain("onCreateFolder(null, scope)");
    expect(src).toContain('rootCreateActions("personal")');
    expect(src).toContain('rootCreateActions("company")');
    // Leerfläche unter den Ordnern muss mitwachsen (nicht nur min-h-16).
    expect(src).toContain('render={<section className="flex min-h-16 min-w-0 flex-1 flex-col" />}');
  });

  it("bietet Neue Notiz per Rechtsklick auf Ordner-Zeilen", () => {
    const src = readFileSync(
      join(process.cwd(), "src/components/notes/NotesTree.tsx"),
      "utf8",
    );
    expect(src).toContain("onCreateNote");
    expect(src).toContain('id: "new-note"');
    expect(src).toContain("notes.tree.newNote");
    expect(src).toContain("onCreateNote(node.id)");
  });

  it("entfernt den Neuer-Ordner-Button aus dem Notes-Chrome", () => {
    const src = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/notes/NotesClient.tsx"),
      "utf8",
    );
    expect(src).not.toMatch(/onClick=\{\(\) => setCreateFolderDraft\(\{ parentId: null/);
    expect(src).not.toContain("data-mobile-first-chrome");
  });
});

describe("NotesClient list/detail create via context menu", () => {
  it("entfernt den Neue-Notiz-Button und bietet Create per Rechtsklick in Liste und Detail", () => {
    const src = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/notes/NotesClient.tsx"),
      "utf8",
    );
    expect(src).not.toMatch(
      /onClick=\{\(\) =>\s*run\(async \(\) => \{\s*const result = await createNote\(\{ folderId: activeFolderId \}\)/,
    );
    expect(src).toContain('paneCreateActions("list")');
    expect(src).toContain('paneCreateActions("detail")');
    expect(src).toContain("`new-note-${pane}`");
    expect(src).toContain("`new-folder-personal-${pane}`");
    expect(src).toContain("`new-folder-company-${pane}`");
    expect(src).toContain("notes.tree.newNote");
    expect(src).toContain("onCreateNote=");
    // Vollhöhe: Leerfläche ohne Ordner/Notiz bleibt Rechtsklick-Ziel.
    expect(src).toContain(
      'render={<div className="flex h-full min-h-0 min-w-0 flex-1 flex-col" />}',
    );
  });
});
