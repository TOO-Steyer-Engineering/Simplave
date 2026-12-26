/**
 * Speicherobjekt-Pfad fuer Notiz-Anhaenge -- eine einzige Quelle der
 * Wahrheit, von der Upload-/Loesch-Aktion
 * (src/app/(main)/dashboard/notes/actions.ts) UND der Ausliefer-Route
 * (src/app/api/notes/attachments/[attachmentId]/route.ts) importiert. Beide
 * muessen bei EXAKT demselben Pfad landen, sonst verfehlt entweder das
 * Hochladen oder das Ausliefern das Objekt -- zwei unabhaengige Kopien
 * derselben Formel wuerden ueber die Zeit auseinanderlaufen (Review-Befund,
 * Fix-Runde 1).
 *
 * Nicht in actions.ts selbst definiert: jede exportierte Funktion einer
 * Datei mit "use server" am Kopf wird von Next.js als eigenstaendige Server
 * Action behandelt und muss deshalb async sein -- eine reine, synchrone
 * Hilfsfunktion kann von dort nicht sauber exportiert werden.
 *
 * Warum der Pfad ueberhaupt so berechnet wird (aus tenant_id/note_id/id statt
 * aus der Spalte storage_path gelesen): storage_path auf
 * notes.note_attachments hat keine Constraint und ist per direktem
 * Datenbankzugriff frei ueberschreibbar (Sicherheitsauflage Task 10).
 * tenant_id, note_id und id sind dagegen fuer eine bestehende Zeile
 * unveraenderlich (Identitaets-Trigger
 * guard_note_attachment_identity_columns, Migration
 * 20260801100100_notes_rls.sql, Runde 9, plus Primaerschluessel fuer id) --
 * ein manipulierter storage_path-Wert kann die Auslieferung dadurch nicht auf
 * ein fremdes Objekt umlenken, weil die Spalte fuer diese Entscheidung nie
 * gelesen wird (live gegen die Entwicklungsdatenbank verifiziert, siehe
 * Task-10-Bericht).
 */
export const NOTES_ATTACHMENTS_BUCKET = "notes";

export function noteAttachmentObjectPath(tenantId: string, noteId: string, attachmentId: string): string {
  return `${tenantId}/${noteId}/${attachmentId}`;
}
