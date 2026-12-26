/**
 * Blob-Ablage des BlockSuite-Editors (eingefuegte Bilder).
 *
 * BlockSuite legt Binaerinhalte NICHT im Y.Doc ab, sondern in einem separaten
 * Blob-Speicher; der Block selbst haelt nur eine Referenz (`prop:sourceId`).
 * Ohne einen dauerhaften Speicher dahinter wuerde ein eingefuegtes Bild in
 * der laufenden Sitzung erscheinen und beim naechsten Laden verschwinden --
 * stiller Datenverlust. Deshalb dieselbe Ablage wie fuer Notiz-Anhaenge (der
 * Bucket "notes"), nur unter einem eigenen Praefix.
 *
 * Abgrenzung zu Notiz-Anhaengen: ein Anhang ist eine eigene Zeile in
 * notes.note_attachments mit Zaehlgrenze, Papierkorb-Bezug und eigener
 * Oberflaeche. Ein BlockSuite-Blob ist ein namenloses Beiwerk EINES Blocks --
 * er braucht keine Zeile, sein Schluessel ist ein Inhalts-Hash und damit
 * selbstbeschreibend. Beides zu vermischen haette die Anhangsliste mit
 * Fragmenten geflutet, die niemand dort erwartet.
 */
import { NOTES_ATTACHMENTS_BUCKET } from "@/lib/notes/attachment-storage";

export { NOTES_ATTACHMENTS_BUCKET };

/**
 * BlockSuite-Blob-Schluessel sind SHA-256 als Base64url inkl. Padding
 * (`=`), siehe @blocksuite/global sha() / lib0 toBase64. Die strikte
 * Pruefung ist der Riegel gegen Pfad-Ausbruch: der Schluessel geht
 * ungefiltert in den Speicherpfad, ein "../" darin wuerde sonst auf fremde
 * Objekte desselben Buckets zeigen.
 */
const BLOB_KEY_RE = /^[A-Za-z0-9_=-]{1,128}$/;

export function isValidBlobKey(key: string): boolean {
  return BLOB_KEY_RE.test(key);
}

/**
 * Eigener Praefix unterhalb von tenant/note, damit ein Blob niemals mit dem
 * Pfad eines Anhangs kollidieren kann: noteAttachmentObjectPath endet auf
 * einer UUID, hier steht an derselben Stelle "blocksuite".
 */
export function noteBlocksuiteBlobPath(tenantId: string, noteId: string, key: string): string {
  return `${tenantId}/${noteId}/blocksuite/${key}`;
}

/**
 * Was der Editor inline einbetten darf. Bewusst enger als
 * NOTES_ALLOWED_ATTACHMENT_TYPES: Blobs werden ohne eigene Oberflaeche und
 * ohne Zeile gespeichert, deshalb nur Bildformate, die der Browser gefahrlos
 * inline darstellt. SVG fehlt absichtlich -- es kann Skript enthalten.
 */
export const NOTES_BLOCKSUITE_BLOB_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

export function resolveBlobContentType(mimeType: string | null): string {
  if (mimeType && NOTES_BLOCKSUITE_BLOB_TYPES.has(mimeType)) return mimeType;
  return "application/octet-stream";
}

export function blocksuiteBlobUrl(noteId: string, key: string): string {
  return `/api/notes/blocksuite-blobs/${noteId}/${key}`;
}
