/**
 * HTML- und Text-Ableitung des Notiz-Inhaltsformats. Server-only mit Absicht
 * (Import-Grenze), aber bewusst OHNE DOM.
 *
 * Frueher: TipTap generateHTML() + Domino-Shim. Unter Next.js im
 * Produktionsprozess scheiterte das an `instanceof`/`createDocument`
 * (siehe Prod-Logs). Deshalb: JSON → HTML rein als String
 * (`jsonContentToHtml`), Text weiter ueber TipTap generateText (kein DOM).
 *
 * Seit dem Wechsel auf den BlockSuite-Page-Editor (Migration
 * 20260821100000) gibt es ZWEI Inhaltsformate in derselben Spalte. Welches
 * vorliegt, sagt notes.notes.editor_kind -- nicht ein Ratespiel am
 * Binaerformat. Die BlockSuite-Ableitung liegt in blocksuite-content.ts und
 * kommt mit nacktem Yjs aus; `@blocksuite/*` wird hier NIE importiert (zieht
 * Lit-Web-Components nach und haelt den Serverprozess offen).
 */
import "server-only";

import * as Y from "yjs";
import { yDocToProsemirrorJSON } from "y-prosemirror";
import { generateText, type JSONContent } from "@tiptap/core";
import { notesEditorExtensions } from "@/lib/notes/editor-extensions";
import { NOTES_YDOC_FIELD } from "@/lib/notes/note-content";
import { jsonContentToHtml } from "@/lib/notes/note-html";
import {
  deriveBlockSuiteHtml,
  deriveBlockSuiteText,
} from "@/lib/notes/blocksuite-content";
import type { NoteEditorKind } from "@/lib/notes/types";

export function deriveNoteContent(
  state: Uint8Array | null,
  editorKind: NoteEditorKind,
): { html: string; text: string } {
  if (!state || state.byteLength === 0) return { html: "", text: "" };

  if (editorKind === "blocksuite") {
    return {
      html: deriveBlockSuiteHtml(state),
      text: deriveBlockSuiteText(state),
    };
  }

  // Altbestand. Wird im laufenden Betrieb nicht mehr erreicht -- eine
  // TipTap-Notiz ist nicht mehr bearbeitbar, saveNoteUpdate weist sie ab --,
  // bleibt aber fuer das Wiederherstellen alter Versionsschnappschuesse und
  // fuer einmalige Auswertungen bestehen.
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const json = yDocToProsemirrorJSON(doc, NOTES_YDOC_FIELD) as JSONContent;
  const extensions = notesEditorExtensions();

  return {
    html: jsonContentToHtml(json),
    text: generateText(json, extensions, { blockSeparator: "\n" }),
  };
}
