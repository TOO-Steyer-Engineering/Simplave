/** Datentypen und Konstanten des Notizen-Moduls. Keine Logik. */

export const NOTES_ATTACHMENT_MAX_BYTES = 26_214_400; // 25 MB
export const NOTES_ATTACHMENT_MAX_COUNT = 20;
/** Spiegelt die CHECK-Constraint auf notes.note_attachments.file_name (Migration 20260801100000_notes_core.sql). */
export const NOTES_ATTACHMENT_FILE_NAME_MAX_LENGTH = 255;
export const NOTES_AUTO_VERSION_LIMIT = 50;
export const NOTES_TRASH_RETENTION_DAYS = 30;
export const NOTES_TITLE_MAX_LENGTH = 200;
export const NOTES_FOLDER_NAME_MAX_LENGTH = 120;

export type NotePermission = "none" | "read" | "write";
export type NoteScope = "personal" | "company";

export type NoteShareRule = {
  targetType: "folder" | "note";
  targetId: string;
  granteeType: "user" | "role" | "department" | "everyone";
  granteeId: string | null;
  permission: "read" | "write";
};

export type NoteViewerContext = {
  userId: string;
  roleIds: string[];
  departmentId: string | null;
  canManageNotes: boolean;
};

export type NoteFolderSubject = {
  id: string;
  scope: NoteScope;
  ownerId: string | null;
  /** Vorfahren von der Wurzel abwaerts, ohne den Ordner selbst. */
  ancestorIds: string[];
};

export type NoteSubject = {
  id: string;
  ownerId: string;
  folder: NoteFolderSubject;
  inheritShares: boolean;
};

export type NoteFolderRow = {
  id: string;
  parent_id: string | null;
  scope: NoteScope;
  owner_id: string | null;
  name: string;
  ancestor_ids: string[];
  sort_order: number;
  deleted_at: string | null;
};

/**
 * Format von {@link NoteRow.ydoc_state}. Beide Editoren legen ihren Inhalt in
 * derselben Spalte ab, aber in zueinander unvertraeglichen Yjs-Strukturen:
 * `tiptap` ist ein y-prosemirror-Fragment unter dem Namen "default"
 * (NOTES_YDOC_FIELD), `blocksuite` ein Blockbaum in der Y.Map "blocks". Aus den Bytes allein
 * liesse sich das nur raten -- die Spalte macht es ausdruecklich
 * (Migration 20260821100000).
 *
 * `tiptap` ist reiner Altbestand und nicht mehr bearbeitbar: der Editor zeigt
 * solche Notizen aus dem gespeicherten content_html an, und saveNoteUpdate
 * weist Schreibversuche darauf ab.
 */
export type NoteEditorKind = "tiptap" | "blocksuite";

export type NoteRow = {
  id: string;
  folder_id: string;
  owner_id: string;
  title: string;
  editor_kind: NoteEditorKind;
  content_html: string;
  content_text: string;
  tags: string[];
  inherit_shares: boolean;
  updated_at: string;
  updated_by: string | null;
  deleted_at: string | null;
  /**
   * true, wenn der AKTUELLE Papierkorb-Zustand dieser Notiz durch das
   * Loeschen ihres Ordners entstanden ist, statt durch ein eigenstaendiges
   * deleteNote (Migration 20260801100400, Task 9). Die Papierkorb-Ansicht
   * (Task 13) zeigt diese Herkunft an, weil restoreNoteFolder nur Notizen
   * mit trashed_by_folder_cascade = true mitnimmt -- eine eigenstaendig
   * geloeschte Notiz bleibt beim Wiederherstellen des Ordners bewusst im
   * Papierkorb.
   */
  trashed_by_folder_cascade: boolean;
  /**
   * Roher Postgres-bytea-Wert (Hex-String im Format "\x1a2b...", siehe
   * decodeState-Kommentar in actions.ts -- verifiziert gegen die echte
   * Datenbank in Task 9), oder null fuer eine brandneue, leere Notiz.
   *
   * Der Editor (Task 12) braucht dieses Feld, um seinen eigenen Y.Doc mit
   * DERSELBEN Yjs-Historie zu starten wie der Server -- nur so erzeugt jedes
   * spaetere Speichern einen echten, minimalen Diff statt eines von der
   * gespeicherten Historie losgeloesten Full-Snapshots. Ein aus content_html
   * neu aufgebauter Y.Doc (prosemirrorToYDoc auf HTML-Basis) haette eine
   * FREMDE Yjs-Identitaet und wuerde beim Zusammenfuehren mit dem
   * gespeicherten Stand denselben Inhalt ein zweites Mal einfuegen statt ihn
   * zu erkennen -- das ist keine Randnotiz, sondern der Unterschied zwischen
   * "Notiz speichert korrekt" und "Inhalt verdoppelt sich bei jedem
   * zweiten Speichern".
   */
  ydoc_state: string | null;
};

export type NoteVersionRow = {
  id: string;
  note_id: string;
  label: string | null;
  is_manual: boolean;
  created_at: string;
  created_by: string | null;
};

export type NoteAttachmentRow = {
  id: string;
  note_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_at: string;
};

export type NoteLinkRow = {
  id: string;
  note_id: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
  /** Aufgeloestes Anzeigelabel; null wenn Ziel unsichtbar. */
  label: string | null;
};

export type FolderLinkRow = {
  id: string;
  folder_id: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
  /** Aufgeloestes Anzeigelabel; null wenn Ziel unsichtbar. */
  label: string | null;
};
