import { describe, expect, it } from "vitest";
import { listWikiExplorerEntries } from "@/lib/notes/wiki-explorer";
import type { NoteFolderRow, NoteRow } from "@/lib/notes/types";

function folder(overrides: Partial<NoteFolderRow> & { id: string }): NoteFolderRow {
  return {
    parent_id: null,
    scope: "personal",
    owner_id: "u1",
    name: overrides.id,
    ancestor_ids: [],
    sort_order: 100,
    deleted_at: null,
    ...overrides,
  };
}

function note(overrides: Partial<NoteRow> & { id: string; folder_id: string }): NoteRow {
  return {
    owner_id: "u1",
    title: overrides.id,
    editor_kind: "blocksuite",
    content_html: "",
    content_text: "",
    tags: [],
    inherit_shares: true,
    updated_at: "2026-09-19T08:09:41.000Z",
    updated_by: "u1",
    deleted_at: null,
    trashed_by_folder_cascade: false,
    ydoc_state: null,
    ...overrides,
  };
}

describe("listWikiExplorerEntries", () => {
  it("zeigt an der Wurzel beide Notizbücher und den Papierkorb", () => {
    const entries = listWikiExplorerEntries({
      folders: [
        folder({ id: "p", name: "testo" }),
        folder({ id: "c", name: "Verträge", scope: "company", owner_id: null }),
      ],
      notes: [note({ id: "n", folder_id: "p", deleted_at: "2026-09-01T00:00:00.000Z" })],
      location: { kind: "root" },
      untitled: "Ohne Titel",
    });
    expect(entries).toEqual([
      { kind: "scope", scope: "personal", count: 1 },
      { kind: "scope", scope: "company", count: 1 },
      { kind: "trash", count: 1 },
    ]);
  });

  it("listet in einem Ordner Unterordner vor Notizen, mit Anzahl und Änderungszeit", () => {
    const entries = listWikiExplorerEntries({
      folders: [
        folder({ id: "parent", name: "Pläne" }),
        folder({ id: "child", name: "Grundrisse", parent_id: "parent", ancestor_ids: ["parent"] }),
      ],
      notes: [note({ id: "n", folder_id: "parent", title: "Protokoll", updated_at: "2026-09-20T10:00:00.000Z" })],
      location: { kind: "folder", folderId: "parent" },
      untitled: "Ohne Titel",
    });
    expect(entries.map((entry) => entry.kind)).toEqual(["folder", "note"]);
    expect(entries[0]).toMatchObject({ id: "child", count: 0, modifiedAt: null });
    expect(entries[1]).toMatchObject({ id: "n", name: "Protokoll", modifiedAt: "2026-09-20T10:00:00.000Z" });
  });

  it("filtert die aktuelle Ebene nach dem Suchtext", () => {
    const entries = listWikiExplorerEntries({
      folders: [folder({ id: "a", name: "Verträge" }), folder({ id: "b", name: "Pläne" })],
      notes: [],
      location: { kind: "scope", scope: "personal" },
      query: "ver",
      untitled: "Ohne Titel",
    });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ kind: "folder", name: "Verträge" });
  });
});
