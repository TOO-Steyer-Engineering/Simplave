import { describe, expect, it } from "vitest";
import { selectWikiNotesDataset, visibleNoteEntityLinks } from "../project-wiki-scope";
import type { NoteAttachmentRow, NoteFolderRow, NoteRow } from "../types";

function folder(partial: Partial<NoteFolderRow> & Pick<NoteFolderRow, "id">): NoteFolderRow {
  return {
    parent_id: null,
    scope: "personal",
    owner_id: "u1",
    name: "x",
    ancestor_ids: [],
    sort_order: 0,
    deleted_at: null,
    ...partial,
  };
}

function note(partial: Partial<NoteRow> & Pick<NoteRow, "id" | "folder_id">): NoteRow {
  return {
    owner_id: "u1",
    title: "n",
    editor_kind: "blocksuite",
    content_html: "",
    content_text: "",
    tags: [],
    inherit_shares: true,
    updated_at: "2026-01-01T00:00:00.000Z",
    updated_by: "u1",
    deleted_at: null,
    trashed_by_folder_cascade: false,
    ydoc_state: null,
    ...partial,
  };
}

describe("selectWikiNotesDataset", () => {
  const root = folder({ id: "root", name: "Meine Notizen" });
  const linked = folder({
    id: "proj",
    parent_id: "root",
    name: "Haus A",
    ancestor_ids: ["root"],
  });
  const other = folder({ id: "other", name: "Privat" });
  const linkedNote = note({ id: "n1", folder_id: "other", title: "Einzel" });
  const inLinkedFolder = note({ id: "n2", folder_id: "proj", title: "Im Ordner" });
  const unrelated = note({ id: "n3", folder_id: "other", title: "Privat" });
  const att: NoteAttachmentRow = {
    id: "a1",
    note_id: "n2",
    file_name: "x.pdf",
    mime_type: "application/pdf",
    size_bytes: 1,
    uploaded_at: "2026-01-01T00:00:00.000Z",
  };

  it("nimmt verknuepfte Ordner plus Vorfahren und Notizen im Ordner oder per Link", () => {
    const result = selectWikiNotesDataset({
      folders: [root, linked, other],
      notes: [linkedNote, inLinkedFolder, unrelated],
      attachments: [att, { ...att, id: "a2", note_id: "n3" }],
      linkedFolderIds: ["proj"],
      linkedNoteIds: ["n1"],
    });
    expect(result.folders.map((f) => f.id).sort()).toEqual(["other", "proj", "root"]);
    expect(result.notes.map((n) => n.id).sort()).toEqual(["n1", "n2"]);
    expect(result.attachments.map((a) => a.id)).toEqual(["a1"]);
  });

  it("leere Links ergeben leeres Dataset", () => {
    const result = selectWikiNotesDataset({
      folders: [root],
      notes: [unrelated],
      attachments: [],
      linkedFolderIds: [],
      linkedNoteIds: [],
    });
    expect(result.folders).toEqual([]);
    expect(result.notes).toEqual([]);
  });
});

describe("visibleNoteEntityLinks", () => {
  const project = { entity_type: "project", entity_id: "p1" };
  const task = { entity_type: "task", entity_id: "t1" };
  const otherProject = { entity_type: "project", entity_id: "p2" };

  it("laesst alle Links ohne omit unveraendert", () => {
    expect(visibleNoteEntityLinks([project, task], null)).toEqual([project, task]);
  });

  it("blendet nur die aktuelle Projekt-Verknuepfung aus", () => {
    expect(
      visibleNoteEntityLinks([project, task, otherProject], {
        entityType: "project",
        entityId: "p1",
      }),
    ).toEqual([task, otherProject]);
  });
});
