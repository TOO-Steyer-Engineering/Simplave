/** Groessen-, Anzahl- und Typpruefung fuer Notiz-Anhaenge. */
import {
  NOTES_ATTACHMENT_MAX_BYTES,
  NOTES_ATTACHMENT_MAX_COUNT,
} from "@/lib/notes/types";

export const NOTES_ALLOWED_ATTACHMENT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/markdown",
]);

/**
 * Teilmenge von NOTES_ALLOWED_ATTACHMENT_TYPES, die der Editor tatsaechlich
 * direkt darstellen kann (Bilder, PDF). Alles andere (Office-Dokumente, CSV,
 * Klartext) wird beim Ausliefern als "attachment" statt "inline" markiert --
 * siehe resolveNoteAttachmentDelivery weiter unten.
 */
export const NOTES_INLINE_ATTACHMENT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

export type AttachmentCheck =
  | { ok: true }
  | { ok: false; reason: "too_large" | "too_many" | "type_not_allowed" };

export function checkAttachment(input: {
  sizeBytes: number;
  mimeType: string;
  existingCount: number;
}): AttachmentCheck {
  if (input.existingCount >= NOTES_ATTACHMENT_MAX_COUNT) {
    return { ok: false, reason: "too_many" };
  }
  if (input.sizeBytes > NOTES_ATTACHMENT_MAX_BYTES) {
    return { ok: false, reason: "too_large" };
  }
  if (!NOTES_ALLOWED_ATTACHMENT_TYPES.has(input.mimeType)) {
    return { ok: false, reason: "type_not_allowed" };
  }
  return { ok: true };
}

/**
 * Bestimmt, mit welchem Content-Type und welcher Content-Disposition ein
 * Anhang ausgeliefert werden darf -- der Klemm-Punkt gegen gespeichertes XSS
 * (Sicherheitsreview, Task 10 Fix-Runde 1).
 *
 * mime_type auf notes.note_attachments hatte urspruenglich keine
 * Datenbank-Pruefung gegen die erlaubte Menge und war ueber PostgREST direkt
 * per UPDATE aenderbar (notes_note_attachments_update verlangt nur
 * Schreibrecht auf die Notiz, keine Typ-Pruefung). Ein Aufrufer konnte damit:
 * eine Datei mit harmlosem, erlaubtem Typ hochladen (checkAttachment prueft
 * NUR beim Hochladen), danach mime_type direkt per PostgREST auf
 * "text/html" umbiegen, die Notiz read-only teilen -- die Ausliefer-Route
 * haette den manipulierten Wert unveraendert in den Content-Type-Header
 * uebernommen und "inline" ausgeliefert: gespeichertes XSS im eigenen
 * Origin, sobald das Opfer den Anhang oeffnet. Eine zusaetzliche
 * CHECK-Constraint auf der Datenbank (Migration
 * 20260801100700_notes_note_attachments_mime_type_check.sql) schliesst den
 * Schreibweg jetzt zwar bereits, aber die Ausliefer-Route klemmt zusaetzlich
 * (Verteidigung in der Tiefe): ein Wert ausserhalb von
 * NOTES_ALLOWED_ATTACHMENT_TYPES wird IMMER auf application/octet-stream
 * abgebildet, unabhaengig davon, was tatsaechlich in der Zeile steht.
 *
 * "inline" ist zusaetzlich nur fuer NOTES_INLINE_ATTACHMENT_TYPES erlaubt --
 * inline+text/plain waere selbst mit korrektem, geklemmtem Content-Type noch
 * Sniffing-Flaeche in Browsern, die X-Content-Type-Options: nosniff
 * ignorieren.
 */
export function resolveNoteAttachmentDelivery(mimeType: string): {
  contentType: string;
  disposition: "inline" | "attachment";
} {
  const contentType = NOTES_ALLOWED_ATTACHMENT_TYPES.has(mimeType)
    ? mimeType
    : "application/octet-stream";
  const disposition = NOTES_INLINE_ATTACHMENT_TYPES.has(contentType) ? "inline" : "attachment";
  return { contentType, disposition };
}
