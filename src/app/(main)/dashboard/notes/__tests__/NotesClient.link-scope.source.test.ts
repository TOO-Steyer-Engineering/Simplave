import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/notes/NotesClient.tsx"),
  "utf8",
);

describe("NotesClient linkScope", () => {
  it("nimmt linkScope und verknuepft Anlegen, ohne wiki-Bridges im Scope", () => {
    expect(src).toMatch(/linkScope/);
    expect(src).toMatch(/createNoteLink/);
    expect(src).toMatch(/createFolderLink/);
    expect(src).toMatch(/projekte\.note/);
    expect(src).toMatch(/embedded = false/);
    expect(src).toMatch(/NotesFolderExplorer/);
    expect(src).toMatch(/rootLabel=\{embedded \? t\("notes\.tree\.wikiTrail"\) : t\("notes\.title"\)\}/);
    const explorer = readFileSync(
      join(process.cwd(), "src/components/notes/NotesFolderExplorer.tsx"),
      "utf8",
    );
    expect(explorer).toMatch(/flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden/);
    expect(src).toMatch(/omitEntityLink=\{linkScope\}/);
    const wikiNote = src.indexOf('useAreaCreateActionBridge("wiki.note"');
    const wikiFolder = src.indexOf('useAreaCreateActionBridge("wiki.folder"');
    expect(wikiNote).toBeGreaterThan(-1);
    expect(src.slice(wikiNote, wikiNote + 280)).toMatch(/linkScope/);
    expect(src.slice(wikiFolder, wikiFolder + 280)).toMatch(/linkScope/);
  });
});
