/**
 * Ordnerinhalt des Projekt-Wikis als flache Liste, analog zum Datei-Explorer:
 * an der Wurzel die beiden Notizbücher und der Papierkorb, darunter Ordner
 * und Notizen der aktuellen Ebene.
 */
import type { NoteFolderRow, NoteRow, NoteScope } from "@/lib/notes/types";

export type WikiExplorerLocation =
  | { kind: "root" }
  | { kind: "scope"; scope: NoteScope }
  | { kind: "folder"; folderId: string }
  | { kind: "trash" };

export type WikiExplorerEntry =
  | { kind: "scope"; scope: NoteScope; count: number }
  | { kind: "trash"; count: number }
  | { kind: "folder"; id: string; name: string; scope: NoteScope; count: number; modifiedAt: string | null }
  | { kind: "note"; id: string; name: string; modifiedAt: string }
  | { kind: "trashed-folder"; id: string; name: string }
  | { kind: "trashed-note"; id: string; name: string; folderName: string | null };

function liveFolders(folders: readonly NoteFolderRow[]): NoteFolderRow[] {
  return folders.filter((folder) => folder.deleted_at === null);
}

function liveNotes(notes: readonly NoteRow[]): NoteRow[] {
  return notes.filter((note) => note.deleted_at === null);
}

function compareFolders(a: NoteFolderRow, b: NoteFolderRow): number {
  return a.sort_order - b.sort_order || a.name.localeCompare(b.name, "de");
}

/** Ordner, deren Elternteil in der sichtbaren Menge fehlt, hängen an der Wurzel. */
export function rootFoldersOfScope(
  folders: readonly NoteFolderRow[],
  scope: NoteScope,
): NoteFolderRow[] {
  const live = liveFolders(folders);
  const ids = new Set(live.map((folder) => folder.id));
  return live
    .filter((folder) => folder.scope === scope && (folder.parent_id === null || !ids.has(folder.parent_id)))
    .slice()
    .sort(compareFolders);
}

function childFolders(folders: readonly NoteFolderRow[], parentId: string): NoteFolderRow[] {
  return liveFolders(folders)
    .filter((folder) => folder.parent_id === parentId)
    .slice()
    .sort(compareFolders);
}

function notesInFolder(notes: readonly NoteRow[], folderId: string): NoteRow[] {
  return liveNotes(notes)
    .filter((note) => note.folder_id === folderId)
    .slice()
    .sort((a, b) => a.title.localeCompare(b.title, "de"));
}

function folderModifiedAt(notes: readonly NoteRow[], folderId: string): string | null {
  let latest: string | null = null;
  for (const note of notesInFolder(notes, folderId)) {
    if (latest === null || note.updated_at > latest) latest = note.updated_at;
  }
  return latest;
}

function folderEntryCount(folders: readonly NoteFolderRow[], notes: readonly NoteRow[], folderId: string): number {
  return childFolders(folders, folderId).length + notesInFolder(notes, folderId).length;
}

function matchesQuery(name: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  return name.toLowerCase().includes(q);
}

export function listWikiExplorerEntries(input: {
  folders: readonly NoteFolderRow[];
  notes: readonly NoteRow[];
  location: WikiExplorerLocation;
  query?: string;
  untitled: string;
}): WikiExplorerEntry[] {
  const query = input.query ?? "";
  const noteName = (note: NoteRow) => (note.title.trim().length > 0 ? note.title : input.untitled);

  if (input.location.kind === "trash") {
    const folders = input.folders.filter((folder) => folder.deleted_at !== null);
    const notes = input.notes.filter((note) => note.deleted_at !== null);
    const entries = [
      ...folders.map((folder) => ({ kind: "trashed-folder" as const, id: folder.id, name: folder.name })),
      ...notes.map((note) => {
        const folderName = input.folders.find((folder) => folder.id === note.folder_id)?.name ?? null;
        return { kind: "trashed-note" as const, id: note.id, name: noteName(note), folderName };
      }),
    ];
    return entries.filter((entry) => matchesQuery(entry.name, query));
  }

  if (input.location.kind === "root") {
    const trashedFolders = input.folders.filter((folder) => folder.deleted_at !== null).length;
    const trashedNotes = input.notes.filter((note) => note.deleted_at !== null).length;
    const entries: WikiExplorerEntry[] = [
      {
        kind: "scope",
        scope: "personal",
        count: rootFoldersOfScope(input.folders, "personal").length,
      },
      {
        kind: "scope",
        scope: "company",
        count: rootFoldersOfScope(input.folders, "company").length,
      },
      { kind: "trash", count: trashedFolders + trashedNotes },
    ];
    return entries;
  }

  const folders =
    input.location.kind === "scope"
      ? rootFoldersOfScope(input.folders, input.location.scope)
      : childFolders(input.folders, input.location.folderId);
  const notes =
    input.location.kind === "folder" ? notesInFolder(input.notes, input.location.folderId) : [];

  const entries = [
    ...folders.map((folder) => ({
      kind: "folder" as const,
      id: folder.id,
      name: folder.name,
      scope: folder.scope,
      count: folderEntryCount(input.folders, input.notes, folder.id),
      modifiedAt: folderModifiedAt(input.notes, folder.id),
    })),
    ...notes.map((note) => ({
      kind: "note" as const,
      id: note.id,
      name: noteName(note),
      modifiedAt: note.updated_at,
    })),
  ];
  return entries.filter((entry) => {
    if (matchesQuery(entry.name, query)) return true;
    if (entry.kind !== "note") return false;
    const note = input.notes.find((row) => row.id === entry.id);
    return matchesQuery(note?.content_text ?? "", query);
  });
}
