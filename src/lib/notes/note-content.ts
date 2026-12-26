/**
 * Isomorpher Teil des Notiz-Inhaltsformats: Yjs-Merge, Text-Ableitung und
 * Titel-Ableitung.
 *
 * Enthaelt bewusst nichts, das ein DOM braucht (kein generateHTML, kein
 * domino, kein `module`-Kernmodul) - dieses Modul darf sowohl vom
 * Browser-Editor (Task 12) als auch vom Server importiert werden.
 *
 * Die HTML-Ableitung (`deriveNoteContent`) braucht ProseMirrors
 * DOMSerializer und lebt deshalb in `note-content.server.ts`
 * (server-only, siehe dort fuer die Begruendung). ydoc_state ist die
 * Quelle der Wahrheit; content_html und content_text entstehen
 * ausschliesslich serverseitig bzw. hier und werden nie direkt
 * geschrieben.
 */
import * as Y from "yjs";
import { yDocToProsemirrorJSON } from "y-prosemirror";
import { generateText, type JSONContent } from "@tiptap/core";
import { notesEditorExtensions } from "@/lib/notes/editor-extensions";
import { NOTES_TITLE_MAX_LENGTH } from "@/lib/notes/types";

/**
 * Name des Yjs-Fragments. Muss im Browser-Editor (Task 12) und in der
 * serverseitigen Ableitung (note-content.server.ts) identisch sein.
 */
export const NOTES_YDOC_FIELD = "default";

export function applyNoteUpdate(
  current: Uint8Array | null,
  update: Uint8Array,
): Uint8Array {
  const doc = new Y.Doc();
  if (current && current.byteLength > 0) Y.applyUpdate(doc, current);
  Y.applyUpdate(doc, update);
  return Y.encodeStateAsUpdate(doc);
}

/**
 * Reiner Suchtext ohne Markup. generateText() ist reines Baum-Ablaufen ohne
 * DOM-Zugriff und funktioniert deshalb unveraendert im Browser wie im
 * nackten Node-Prozess.
 */
export function deriveNoteText(state: Uint8Array | null): string {
  if (!state || state.byteLength === 0) return "";

  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const json = yDocToProsemirrorJSON(doc, NOTES_YDOC_FIELD) as JSONContent;

  return generateText(json, notesEditorExtensions(), { blockSeparator: "\n" });
}

export function deriveNoteTitle(text: string): string {
  const firstLine = text
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (!firstLine) return "";
  return firstLine.slice(0, NOTES_TITLE_MAX_LENGTH);
}
