/**
 * Baut aus der flachen Ordnerliste den Baum fuer die Navigation.
 *
 * Die Wurzeln "Meine Notizen", "Unternehmen" und "Papierkorb" sind virtuell —
 * es gibt keine Wurzelzeilen in der Datenbank, nur Ordner ohne Elternteil.
 */
import type { NoteFolderRow, NoteRow, NoteScope } from "@/lib/notes/types";

export type NotesTreeNode = {
  id: string;
  name: string;
  scope: NoteScope;
  children: NotesTreeNode[];
  depth: number;
};

export type NotesTreeRoots = {
  personal: NotesTreeNode[];
  company: NotesTreeNode[];
  trash: NoteFolderRow[];
  /**
   * Anzahl der Eintraege, die der Papierkorb-Bereich der Oberflaeche
   * tatsaechlich anzeigt: geloeschte Ordner UND geloeschte Notizen zusammen
   * (NotesClient.tsx listet beide in EINER gemeinsamen Liste, siehe dortiger
   * Kommentar "Papierkorb-Ansicht"). `trash.length` allein zaehlt nur die
   * Ordner -- vor diesem Fix zeigte der Baum "0 Eintraege", nachdem man eine
   * einzelne Notiz (nicht ihren Ordner) geloescht hatte, waehrend das Panel
   * daneben genau diese Notiz auflistete (Ganzheits-Review, Finding 4).
   */
  trashCount: number;
};

function compare(a: NoteFolderRow, b: NoteFolderRow): number {
  return a.sort_order - b.sort_order || a.name.localeCompare(b.name, "de");
}

function setDepth(node: NotesTreeNode, depth: number): void {
  node.depth = depth;
  for (const child of node.children) setDepth(child, depth + 1);
}

export function buildNotesTree(
  rows: NoteFolderRow[],
  /**
   * Nur `deleted_at` wird gebraucht (Pick statt des vollen NoteRow) -- damit
   * bleibt diese Funktion so lose wie moeglich an die Notiz-Zeilenform
   * gekoppelt und der bestehende Test-Aufbau (folder(...) in
   * folder-tree.test.ts) muss nicht auf komplette Notiz-Fixtures umgestellt
   * werden, um nur die Papierkorb-Zaehlung zu pruefen.
   */
  notes: Pick<NoteRow, "deleted_at">[] = [],
): NotesTreeRoots {
  const trash = rows.filter((r) => r.deleted_at !== null);
  const live = rows.filter((r) => r.deleted_at === null).slice().sort(compare);
  const trashedNoteCount = notes.filter((n) => n.deleted_at !== null).length;

  const nodes = new Map<string, NotesTreeNode>();
  for (const row of live) {
    nodes.set(row.id, {
      id: row.id,
      name: row.name,
      scope: row.scope,
      children: [],
      depth: 0,
    });
  }

  const roots: NotesTreeNode[] = [];
  for (const row of live) {
    const node = nodes.get(row.id)!;
    const parent = row.parent_id === null ? undefined : nodes.get(row.parent_id);
    // Ist der Elternordner nicht sichtbar, haengt das Kind an der Wurzel —
    // sonst wuerde es aus dem Baum fallen und waere unerreichbar.
    if (parent) parent.children.push(node);
    else roots.push(node);
  }

  for (const root of roots) setDepth(root, 0);

  return {
    personal: roots.filter((n) => n.scope === "personal"),
    company: roots.filter((n) => n.scope === "company"),
    trash,
    trashCount: trash.length + trashedNoteCount,
  };
}

export type NotesFolderTrailItem = {
  key: string;
  folderId: string | null;
  label: string;
};

/** Pfad von der virtuellen Wurzel bis zum offenen Ordner (ohne Papierkorb). */
export function notesFolderTrail(
  folders: readonly NoteFolderRow[],
  folderId: string | null,
  rootLabel: (scope: NoteScope) => string,
): NotesFolderTrailItem[] {
  if (!folderId) return [];
  const live = folders.filter((row) => row.deleted_at === null);
  const folder = live.find((row) => row.id === folderId);
  if (!folder) return [];

  const byId = new Map(live.map((row) => [row.id, row]));
  const items: NotesFolderTrailItem[] = [
    { key: `root:${folder.scope}`, folderId: null, label: rootLabel(folder.scope) },
  ];
  for (const ancestorId of folder.ancestor_ids) {
    const ancestor = byId.get(ancestorId);
    if (!ancestor) continue;
    items.push({ key: ancestor.id, folderId: ancestor.id, label: ancestor.name });
  }
  items.push({ key: folder.id, folderId: folder.id, label: folder.name });
  return items;
}
