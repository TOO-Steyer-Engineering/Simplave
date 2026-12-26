import type { NoteAttachmentRow, NoteFolderRow, NoteRow } from "./types";

export type ProjectWikiLinkScope = { entityType: "project"; entityId: string };

/** Im Projekt-Wiki die Eigen-Verknüpfung ausblenden; allgemeines Wiki bleibt unverändert. */
export function visibleNoteEntityLinks<T extends { entity_type: string; entity_id: string }>(
  links: T[],
  omit: ProjectWikiLinkScope | null | undefined,
): T[] {
  if (!omit) return links;
  return links.filter(
    (link) => !(link.entity_type === omit.entityType && link.entity_id === omit.entityId),
  );
}

export function selectWikiNotesDataset(input: {
  folders: NoteFolderRow[];
  notes: NoteRow[];
  attachments: NoteAttachmentRow[];
  linkedFolderIds: string[];
  linkedNoteIds: string[];
}): {
  folders: NoteFolderRow[];
  notes: NoteRow[];
  attachments: NoteAttachmentRow[];
} {
  const linkedFolderSet = new Set(input.linkedFolderIds);
  const linkedNoteSet = new Set(input.linkedNoteIds);
  const seed = new Set(linkedFolderSet);
  for (const n of input.notes) {
    if (linkedNoteSet.has(n.id)) seed.add(n.folder_id);
  }
  const visibleFolderIds = new Set<string>();
  for (const folder of input.folders) {
    if (seed.has(folder.id)) {
      visibleFolderIds.add(folder.id);
      for (const ancestor of folder.ancestor_ids) visibleFolderIds.add(ancestor);
    }
  }
  const folders = input.folders.filter((f) => visibleFolderIds.has(f.id));
  const notes = input.notes.filter(
    (n) => linkedNoteSet.has(n.id) || linkedFolderSet.has(n.folder_id),
  );
  const noteIds = new Set(notes.map((n) => n.id));
  const attachments = input.attachments.filter((a) => noteIds.has(a.note_id));
  return { folders, notes, attachments };
}
