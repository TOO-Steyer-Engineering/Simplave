export type EntityLinkedFolder = { id: string; name: string };
export type EntityLinkedNote = { id: string; title: string; folderId: string };

export function groupLinkedNotesForEntity(
  folders: EntityLinkedFolder[],
  notes: EntityLinkedNote[],
): { folders: EntityLinkedFolder[]; einzelnotizen: EntityLinkedNote[] } {
  const folderIds = new Set(folders.map((folder) => folder.id));
  return {
    folders,
    einzelnotizen: notes.filter((note) => !folderIds.has(note.folderId)),
  };
}
