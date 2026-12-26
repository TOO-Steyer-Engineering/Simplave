/**
 * Gemeinsamer Fehlerschluessel-Uebersetzer fuer das Notizen-Modul.
 *
 * Lebt bewusst in einem eigenen, isomorphen Modul statt in NotesClient.tsx:
 * NoteEditor.tsx importierte diese Funktion zuvor direkt aus NotesClient.tsx,
 * was einen Zirkelimport ergab (NotesClient importiert NoteEditor fuer die
 * Anzeige, NoteEditor importierte notesErrorMessage aus NotesClient zurueck).
 * Heute folgenlos, weil beide Module am Ende ueber denselben Modul-Graphen
 * aufgeloest werden, aber fragil -- eine kuenftige Aenderung an einer der
 * beiden Seiten koennte das umkippen. Ein gemeinsames Blatt-Modul ohne
 * Rueckimport ist die robustere Loesung (Review-Runde 1 zu Task 12).
 *
 * Alle Fehlercodes, die createNoteFolder/renameNoteFolder/deleteNoteFolder/
 * createNote/saveNoteUpdate/uploadNoteAttachment tatsaechlich zurueckgeben
 * koennen: die generischen Kontext-Fehler aus requireWriteContext, die
 * eigenen Validierungsfehler dieser Aktionen, und -- ueber mapNotesDbError --
 * jede der 22 stabilen Datenbank-Regeln aus src/lib/notes/db-errors.ts (die
 * Zuordnung ist eine reine Textzuordnung ohne Annahme ueber den Aufrufer,
 * siehe Kommentar dort, deckt also auch Regeln ab, die diese Aktionen heute
 * noch nicht ausloesen koennen).
 *
 * Ein Fehlercode, der NICHT in dieser Liste steht, ist entweder ein
 * kuenftiger, hier noch nicht bekannter Datenbanktext (mapNotesDbError faellt
 * dann auf den rohen Postgres-Text zurueck) oder ein Programmierfehler --
 * beides darf niemals als woertlicher `notes.errors.<text>`-Schluessel auf
 * dem Bildschirm landen (siehe notesErrorMessage unten).
 */
export const NOTES_KNOWN_ERROR_CODES = new Set([
  "auth",
  "tenant",
  "forbidden",
  "invalid_name",
  "invalid_id",
  "invalid_input",
  "invalid_file_name",
  "invalid_file_size",
  "insert_failed",
  "not_found",
  "not_found_or_forbidden",
  "count_failed",
  "too_large",
  "too_many",
  "type_not_allowed",
  "cycle",
  "scope_mismatch",
  "parent_not_found",
  "delete_forbidden",
  "move_forbidden",
  "move_target_forbidden",
  "move_same_step",
  "move_target_not_company",
  "note_move_forbidden",
  "note_move_target_forbidden",
  "note_move_target_not_company",
  "scope_foreign_content",
  "scope_owner_missing",
  "owner_required",
  "owner_change_forbidden",
  "owner_transfer_forbidden",
  "ancestor_ids_readonly",
  "immutable_field",
  "attachment_move_forbidden",
  "note_trash_marker_readonly",
  "conflict_retry",
  // Task 13: notes.guard_note_trash_content_readonly (Migration
  // 20260801100800) -- Inhalt einer papierkorbierten Notiz ist
  // schreibgeschuetzt.
  "note_trashed_readonly",
  "target_not_found",
  "invalid_entity_type",
  "link_exists",
  // saveNoteUpdate lehnt Notizen aus dem frueheren TipTap-Editor ab
  // (Migration 20260821100000). Die Oberflaeche bietet dafuer keinen Editor
  // mehr an -- dieser Code erreicht sie nur ueber einen veralteten offenen
  // Tab oder einen direkten Aufruf.
  "legacy_note_read_only",
  // saveNoteUpdate lehnt einen Merge ohne affine:page ab -- sonst speichert
  // ein reines Delta ohne Basisbaum einen Stand, den der Editor nicht laden kann.
  "invalid_ydoc",
]);

export function notesErrorMessage(t: (key: string) => string, code: string): string {
  return t(`notes.errors.${NOTES_KNOWN_ERROR_CODES.has(code) ? code : "unknown"}`);
}
