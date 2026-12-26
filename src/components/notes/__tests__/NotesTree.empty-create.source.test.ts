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

describe("Notes explorer create via context menu", () => {
  // Liste/Detail sind in NotesFolderExplorer aufgegangen; Anlegen bleibt Rechtsklick, kein Button.
  it("entfernt den Neue-Notiz-Button und bietet Create per Rechtsklick auf Fläche und Zeilen", () => {
    const client = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/notes/NotesClient.tsx"),
      "utf8",
    );
    const explorer = readFileSync(
      join(process.cwd(), "src/components/notes/NotesFolderExplorer.tsx"),
      "utf8",
    );
    expect(client).not.toMatch(
      /onClick=\{\(\) =>\s*run\(async \(\) => \{\s*const result = await createNote\(\{ folderId: activeFolderId \}\)/,
    );
    expect(client).toContain("<NotesFolderExplorer");
    expect(client).toContain("onCreateNote=");
    expect(client).toContain("onCreateFolder=");
    expect(explorer).toContain('id: "new-note"');
    expect(explorer).toContain('id: "new-folder-personal"');
    expect(explorer).toContain('id: "new-folder-company"');
    expect(explorer).toContain("notes.tree.newNote");
    expect(explorer).toContain("onCreateNote(entry.id)");
    // Leerfläche ohne Ordner/Notiz bleibt Rechtsklick-Ziel und füllt die Höhe.
    expect(explorer).toMatch(
      /<AppContextMenuSurface\s+actions=\{fieldActions\}\s+render=\{<div className="flex min-h-0 min-w-0 flex-1 flex-col" \/>\}/,
    );
  });
});
