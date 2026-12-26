"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import {
  NOTES_ATTACHMENT_FILE_NAME_MAX_LENGTH,
  NOTES_FOLDER_NAME_MAX_LENGTH,
  NOTES_TITLE_MAX_LENGTH,
  type FolderLinkRow,
  type NoteAttachmentRow,
  type NoteEditorKind,
  type NoteLinkRow,
  type NoteRow,
  type NoteScope,
  type NoteVersionRow,
} from "@/lib/notes/types";
import { mapNotesDbError } from "@/lib/notes/db-errors";
import { deriveNoteContent } from "@/lib/notes/note-content.server";
import {
  blockSuiteStateFromPlainText,
  blockSuiteStateHasPageRoot,
} from "@/lib/notes/blocksuite-content";
import { applyNoteUpdate, deriveNoteTitle } from "@/lib/notes/note-content";
import { selectVersionsToPrune } from "@/lib/notes/note-versions";
import { checkAttachment } from "@/lib/notes/attachment-rules";
import { NOTES_ATTACHMENTS_BUCKET, noteAttachmentObjectPath } from "@/lib/notes/attachment-storage";
import { isNoteLinkEntityType, type NoteLinkEntityType } from "@/lib/notes/note-link-types";
import { groupLinkedNotesForEntity } from "@/lib/notes/entity-link-grouping";
import {
  fetchNoteLinkCandidates,
  fetchNoteLinkDisplayLabel,
  verifyNoteLinkTargetExists,
} from "@/lib/notes/note-link-entities.server";

export type ActionResult = { ok: true } | { ok: false; error: string };

async function requireWriteContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" };

  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false as const, error: "tenant" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTES_WRITE))) {
    return { ok: false as const, error: "forbidden" };
  }
  return { ok: true as const, supabase, tenantId, userId: user.id };
}

async function requireReadContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" };

  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false as const, error: "tenant" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTES_READ))) {
    return { ok: false as const, error: "forbidden" };
  }
  return { ok: true as const, supabase, tenantId, userId: user.id };
}

function cleanName(raw: string): string | null {
  const name = raw.trim();
  if (name.length === 0 || name.length > NOTES_FOLDER_NAME_MAX_LENGTH) return null;
  return name;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * deleteNoteFolder/restoreNoteFolder rufen die RPC-Funktionen
 * notes.delete_folder_subtree/notes.restore_folder_subtree auf
 * (Migration 20260801100300); ein ungueltiger Wert wuerde dort ohnehin am
 * uuid-Parametertyp scheitern (kein Injektionsrisiko mehr, PostgREST
 * uebergibt Parameter typisiert, nicht als String-interpolierten Filter) --
 * die Pruefung hier liefert nur einen sauberen, fruehen Fehlerschluessel
 * statt eines rohen Postgres-Cast-Fehlers.
 */
function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export async function loadNotePreview(input: { noteId: string }): Promise<
  | { ok: true; note: NoteRow; attachments: NoteAttachmentRow[]; canWrite: boolean }
  | { ok: false; error: string }
> {
  const ctx = await requireReadContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.noteId)) return { ok: false, error: "invalid_id" };

  const { data: note, error } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .select(
      "id, folder_id, owner_id, title, editor_kind, content_html, content_text, tags, inherit_shares, updated_at, updated_by, deleted_at, trashed_by_folder_cascade, ydoc_state",
    )
    .eq("id", input.noteId)
    .maybeSingle();

  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!note) return { ok: false, error: "not_found" };

  const { data: attachments } = await ctx.supabase
    .schema("notes")
    .from("note_attachments")
    .select("id, note_id, file_name, mime_type, size_bytes, uploaded_at")
    .eq("note_id", input.noteId)
    .order("uploaded_at", { ascending: true });

  const canWrite = await hasPermission(ctx.supabase, PERMISSION_KEYS.NOTES_WRITE);

  return {
    ok: true,
    note: note as NoteRow,
    attachments: (attachments ?? []) as NoteAttachmentRow[],
    canWrite,
  };
}

export async function createNoteFolder(input: {
  parentId: string | null;
  scope: NoteScope;
  name: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;

  const name = cleanName(input.name);
  if (!name) return { ok: false, error: "invalid_name" };

  // Unternehmensordner auf oberster Ebene darf nur anlegen, wer verwalten darf.
  if (input.scope === "company" && input.parentId === null) {
    if (!(await hasPermission(ctx.supabase, PERMISSION_KEYS.NOTES_MANAGE))) {
      return { ok: false, error: "forbidden" };
    }
  }

  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("folders")
    .insert({
      tenant_id: ctx.tenantId,
      parent_id: input.parentId,
      scope: input.scope,
      // Auch Unternehmensordner haben einen Eigentuemer: die anlegende Person.
      // Bei 'personal' ist owner_id zusaetzlich per CHECK-Constraint Pflicht.
      owner_id: ctx.userId,
      name,
      created_by: ctx.userId,
      updated_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: error ? mapNotesDbError(error) : "insert_failed" };

  revalidatePath(Routes.notes.root);
  return { ok: true, id: data.id as string };
}

export async function renameNoteFolder(input: {
  folderId: string;
  name: string;
}): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;

  const name = cleanName(input.name);
  if (!name) return { ok: false, error: "invalid_name" };

  // Nur "name" und "updated_by" -- niemals ancestor_ids oder id mitsenden,
  // beide sind trigger-gepflegt/unveraenderlich (siehe Task-8-Auftrag).
  //
  // .select("id") + Zeilenzahl-Pruefung (Ganzheits-Review, Finding 1): ohne
  // sie meldet ein .update().eq() Erfolg, selbst wenn die RLS-USING-Klausel
  // von notes_folders_update (verlangt effective_permission = 'write') die
  // Zeile herausgefiltert hat -- z. B. ein veralteter Ordner-Stand (in einem
  // anderen Tab bereits geloescht) oder, ab Stufe 2, eine Person mit nur
  // Lese-Freigabe auf diesen Ordner. 0 betroffene Zeilen, kein Fehler von
  // Postgres -- ohne diese Pruefung haette die Oberflaeche { ok: true }
  // gemeldet, revalidiert und weiterhin den unveraenderten Namen gezeigt.
  // Gleiches Muster wie deleteNote/restoreNote/saveNoteUpdate weiter unten.
  const { data: updated, error } = await ctx.supabase
    .schema("notes")
    .from("folders")
    .update({ name, updated_by: ctx.userId })
    .eq("id", input.folderId)
    .select("id");

  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!updated || updated.length === 0) return { ok: false, error: "not_found_or_forbidden" };
  revalidatePath(Routes.notes.root);
  return { ok: true };
}

/**
 * Noch ohne Aufrufer in der Oberflaeche (Ganzheits-Review, Finding 2): es
 * gibt bisher keine "Ordner verschieben"-Handlung im Baum (kein Drag&Drop,
 * kein Kontextmenue-Eintrag). Die RPC bleibt trotzdem bewusst exportiert
 * statt geloescht zu werden -- anders als moveNoteFolder selbst ist das
 * Rechte-/Zyklus-Fundament darunter kein Nebenprodukt, sondern eigens gebaut
 * und bereits scharf: notes.sync_folder_ancestors, die Zyklus-Pruefung im
 * Trigger, und die eigenen Fehlerschluessel move_forbidden/
 * move_target_forbidden/move_same_step/move_target_not_company (siehe
 * db-errors.ts und deren Uebersetzungen in notes.errors.*) sind ausdruecklich
 * fuer GENAU diese Aktion angelegt, nicht fuer Ordner-Anlegen oder -Loeschen.
 * Sie ergeben ohne einen Aufrufer keinen Sinn. Entscheidung: exportiert
 * lassen, mit demselben Zeilenzahl-Schutz wie jede andere schreibende Aktion
 * hier (siehe renameNoteFolder oben) -- eine kuenftige "Verschieben"-Handlung
 * (z. B. Drag&Drop im Baum oder ein Kontextmenue-Eintrag "Verschieben nach…",
 * vermutlich Stufe 2 zusammen mit dem Freigabe-Dialog, weil Verschieben laut
 * Design-Dokument aendert, welche Freigaben greifen) kann direkt darauf
 * aufsetzen. Bis dahin ist dies eine erreichbare, aber von nirgendwo in der
 * Oberflaeche ausgeloeste Server-Aktion -- das ist mit dem Row-Level-Security-
 * Schutz unten kein Sicherheitsrisiko mehr, nur eine tote Oberflaechen-Luecke.
 */
export async function moveNoteFolder(input: {
  folderId: string;
  parentId: string | null;
}): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;

  if (input.parentId === input.folderId) {
    return { ok: false, error: "cycle" };
  }

  // Nur "parent_id" und "updated_by" -- ancestor_ids berechnet
  // notes.sync_folder_ancestors serverseitig neu (Task 1).
  //
  // .select("id") + Zeilenzahl-Pruefung (Ganzheits-Review, Finding 2, gleiche
  // Begruendung wie bei renameNoteFolder oben): notes_folders_update filtert
  // auf effective_permission = 'write' -- ohne die Pruefung meldete diese
  // Aktion auch dann Erfolg, wenn RLS die Zeile herausgefiltert hat (z. B.
  // eine Person mit nur Lesefreigabe am Ordner, ab Stufe 2 der naheliegendste
  // Fall).
  const { data: updated, error } = await ctx.supabase
    .schema("notes")
    .from("folders")
    .update({ parent_id: input.parentId, updated_by: ctx.userId })
    .eq("id", input.folderId)
    .select("id");

  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!updated || updated.length === 0) return { ok: false, error: "not_found_or_forbidden" };
  revalidatePath(Routes.notes.root);
  return { ok: true };
}

export async function deleteNoteFolder(input: { folderId: string }): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.folderId)) return { ok: false, error: "invalid_id" };

  // Atomar ueber RPC (Migration 20260801100300, Task 8 Fix-Runde 1,
  // Important 1): Ordner-Teilbaum UND zugehoerige Notizen werden in EINEM
  // SQL-Kommando (= einer Transaktion) markiert. Scheitert der
  // Notizen-Schritt an einem Identitaets-Trigger (z. B. eine Notiz ist nur
  // ueber eine reine Notiz-Schreibfreigabe erreichbar, nicht ueber
  // Eigentum/notes.manage), rollt Postgres auch den bereits erfolgten
  // Ordner-Schritt automatisch zurueck -- kein Zwischenzustand "Ordner im
  // Papierkorb, Notiz nicht" mehr moeglich.
  const { data, error } = await ctx.supabase
    .schema("notes")
    .rpc("delete_folder_subtree", { p_folder_id: input.folderId });
  if (error) return { ok: false, error: mapNotesDbError(error) };

  // Leeres Array heisst: der Ordner existiert nicht ODER der Aufrufer hat
  // keine Schreib-Policy-Berechtigung am Wurzelordner des Teilbaums (RLS
  // filtert die Zeile dann schon in der UPDATE-Policy der Funktion lautlos
  // heraus, 0 Zeilen, kein Fehler). Aus Sicht der Oberflaeche bewusst nicht
  // unterscheidbar (kein Hinweis auf Existenz einer fuer den Aufrufer
  // unsichtbaren Zeile).
  if (!data || (data as string[]).length === 0) {
    return { ok: false, error: "not_found_or_forbidden" };
  }

  revalidatePath(Routes.notes.root);
  return { ok: true };
}

export async function restoreNoteFolder(input: { folderId: string }): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.folderId)) return { ok: false, error: "invalid_id" };

  // Gegenstueck zu deleteNoteFolder, gleiche Begruendung: Ordner-Teilbaum
  // UND die zuvor mitgeloeschten Notizen atomar in einer RPC.
  const { data, error } = await ctx.supabase
    .schema("notes")
    .rpc("restore_folder_subtree", { p_folder_id: input.folderId });
  if (error) return { ok: false, error: mapNotesDbError(error) };

  if (!data || (data as string[]).length === 0) {
    return { ok: false, error: "not_found_or_forbidden" };
  }

  revalidatePath(Routes.notes.root);
  return { ok: true };
}

/**
 * bytea kommt von PostgREST als Hex-String im Postgres-Standardformat
 * ("\\x1a2b...") zurueck, nicht als Base64 -- verifiziert gegen die echte
 * Datenbank (siehe Task-9-Bericht). Wird geschrieben, indem derselbe
 * Hex-String zurueckgeschickt wird -- symmetrisch zum Lesen und damit am
 * verlaesslichsten.
 */
function decodeState(value: unknown): Uint8Array | null {
  if (typeof value !== "string" || value.length === 0) return null;
  if (value.startsWith("\\x")) return Buffer.from(value.slice(2), "hex");
  return Buffer.from(value, "base64");
}

function encodeState(state: Uint8Array): string {
  return `\\x${Buffer.from(state).toString("hex")}`;
}

export async function createNote(input: {
  folderId: string;
  title?: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.folderId)) return { ok: false, error: "invalid_id" };

  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .insert({
      tenant_id: ctx.tenantId,
      folder_id: input.folderId,
      owner_id: ctx.userId,
      title: (input.title ?? "").slice(0, NOTES_TITLE_MAX_LENGTH),
      // Ausdruecklich, obwohl die Spalte seit Migration 20260821100000
      // ohnehin auf 'blocksuite' vorbelegt ist: welchen Editor eine neue
      // Notiz bekommt, ist eine Entscheidung dieses Moduls und soll hier
      // lesbar sein, nicht nur im Schema.
      editor_kind: "blocksuite" satisfies NoteEditorKind,
      created_by: ctx.userId,
      updated_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: error ? mapNotesDbError(error) : "insert_failed" };

  revalidatePath(Routes.notes.root);
  return { ok: true, id: data.id as string };
}

export async function saveNoteUpdate(input: {
  noteId: string;
  updateBase64: string;
  title?: string;
}): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.noteId)) return { ok: false, error: "invalid_id" };

  const { data: current, error: readError } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .select("ydoc_state, title, editor_kind")
    .eq("id", input.noteId)
    .single();
  if (readError || !current) {
    return { ok: false, error: readError ? mapNotesDbError(readError) : "not_found" };
  }

  // Altbestand ist eingefroren (Migration 20260821100000): eine TipTap-Notiz
  // hat ein y-prosemirror-Fragment als ydoc_state, der Editor schickt aber
  // BlockSuite-Updates. Beides in denselben Y.Doc zu mischen ergaebe ein
  // Dokument mit zwei unabhaengigen Wurzeln -- die Ableitung saehe nur noch
  // eine davon, und welche, haenge an der Reihenfolge. Deshalb hier hart
  // ablehnen statt still danebenzuschreiben. Die Oberflaeche bietet fuer
  // solche Notizen ohnehin keinen Editor mehr an; dieser Zweig faengt
  // direkte Aufrufe und veraltete offene Tabs ab.
  if ((current.editor_kind as NoteEditorKind) !== "blocksuite") {
    return { ok: false, error: "legacy_note_read_only" };
  }

  const merged = applyNoteUpdate(
    decodeState(current.ydoc_state),
    Buffer.from(input.updateBase64, "base64"),
  );
  // Ein Delta ohne Basisbaum (neue Notiz, Client hatte den Baum lokal
  // gebaut und als "schon synchron" markiert) ergibt ein Y.Doc ohne
  // affine:page -- der Editor bricht dann mit "keine Seitenwurzel" ab.
  if (!blockSuiteStateHasPageRoot(merged)) {
    return { ok: false, error: "invalid_ydoc" };
  }
  let html: string;
  let text: string;
  try {
    ({ html, text } = deriveNoteContent(merged, "blocksuite"));
  } catch (err) {
    // Ohne diesen Fang wuerde ein DOM-Fehler in deriveNoteContent die
    // Server Action hart abbrechen und im Client nur als generisches
    // "unknown" landen (Prod: createHTMLDocument/instanceof unter
    // domino). Mit Fang bleibt der Fehlercode stabil uebersetzbar.
    console.error("[notes] deriveNoteContent failed", err);
    return { ok: false, error: "unknown" };
  }

  const title =
    input.title !== undefined
      ? input.title.slice(0, NOTES_TITLE_MAX_LENGTH)
      : (current.title as string).trim().length > 0
        ? (current.title as string)
        : deriveNoteTitle(text);

  // Nur Inhalt und Titel -- niemals id/tenant_id/owner_id/folder_id/
  // inherit_shares mitsenden (Auftragsvorgabe): diese Spalten sind entweder
  // trigger-gepflegt/unveraenderlich oder tragen eine eigene, hier nicht
  // gemeinte Verschiebe-/Vererbungs-Autoritaet.
  //
  // .select("id") + Zeilenzahl-Pruefung (Fix-Runde 1, Important 2): die
  // SELECT oben deckt nur die LESE-Schwelle ab (effective_permission <>
  // 'none'), nicht die SCHREIB-Schwelle (= 'write'). Ein blosses
  // .update().eq() ohne .select() meldet Erfolg, selbst wenn die
  // RLS-USING-Klausel des UPDATE die Zeile herausgefiltert hat (z. B. eine
  // Person mit nur Lesefreigabe) -- Postgres betrifft dann 0 Zeilen und
  // wirft keinen Fehler. Ohne diese Pruefung wuerde eine solche Person
  // { ok: true } erhalten, waehrend ihre Bearbeitung lautlos verworfen
  // wurde. Gleiches Muster wie deleteNoteFolder/restoreNoteFolder.
  const { data: updated, error } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .update({
      ydoc_state: encodeState(merged),
      content_html: html,
      content_text: text,
      title,
      updated_by: ctx.userId,
    })
    .eq("id", input.noteId)
    .select("id");

  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!updated || updated.length === 0) return { ok: false, error: "not_found_or_forbidden" };

  // Ohne Revalidierung blieb die Notizliste (Titel, insbesondere ein per
  // deriveNoteTitle automatisch abgeleiteter) auf dem Stand des letzten
  // vollen Seitenaufrufs haengen, bis die Seite neu geladen wurde --
  // sichtbar z. B. beim Zurueckwechseln zu einer Notiz nach einem
  // Auto-Speichern in einer anderen (Review-Runde 1 zu Task 12). Gleiches
  // Muster wie deleteNote/restoreNote/restoreNoteVersion unten.
  revalidatePath(Routes.notes.root);
  return { ok: true };
}

/**
 * Schreibt eine TipTap-Notiz in ein BlockSuite-Dokument um, damit sie wieder
 * bearbeitbar ist. Der Blockbaum wird aus content_text gebaut -- bewusst
 * verlustbehaftet (kein HTML-Parser, keine Tabellen), aber der Text bleibt
 * erhalten. Ohne diesen Weg waeren alle Altnotizen dauerhaft eingefroren,
 * obwohl saveNoteUpdate TipTap-Updates ablehnt.
 */
export async function convertLegacyNoteToBlockSuite(input: {
  noteId: string;
}): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.noteId)) return { ok: false, error: "invalid_id" };

  const { data: current, error: readError } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .select("editor_kind, content_text")
    .eq("id", input.noteId)
    .single();
  if (readError || !current) {
    return { ok: false, error: readError ? mapNotesDbError(readError) : "not_found" };
  }
  if ((current.editor_kind as NoteEditorKind) === "blocksuite") {
    return { ok: true };
  }

  const state = blockSuiteStateFromPlainText(String(current.content_text ?? ""));
  const { html, text } = deriveNoteContent(state, "blocksuite");

  const { data: updated, error } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .update({
      editor_kind: "blocksuite" satisfies NoteEditorKind,
      ydoc_state: encodeState(state),
      content_html: html,
      content_text: text,
      updated_by: ctx.userId,
    })
    .eq("id", input.noteId)
    .select("id");

  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!updated || updated.length === 0) return { ok: false, error: "not_found_or_forbidden" };
  revalidatePath(Routes.notes.root);
  return { ok: true };
}

export async function deleteNote(input: { noteId: string }): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.noteId)) return { ok: false, error: "invalid_id" };

  // trashed_by_folder_cascade ausdruecklich auf false (Migration
  // 20260801100400): ein eigenstaendiges Loeschen ist per Definition NICHT
  // durch eine Ordner-Kaskade ausgeloest -- unabhaengig davon, ob die Notiz
  // vorher schon einmal kaskadiert im Papierkorb lag. Dieser Aufruf setzt
  // IMMER einen frischen deleted_at-Zeitstempel, auch wenn die Notiz
  // bereits (durch eine Ordner-Kaskade) im Papierkorb liegt -- deleted_at
  // wechselt dann von einem alten auf einen neuen NICHT-NULL-Wert, ohne die
  // NULL-Grenze zu ueberqueren. Genau dafuer ist der Trigger-Schutz
  // (guard_notes_notes_trash_marker, verschaerft in 20260801100500, dann
  // gerichtet gemacht in 20260801100600, Fix-Runde 2) bewusst asymmetrisch:
  // true -> false (diese Umklassifizierung "durch Kaskade" zu
  // "eigenstaendig entsorgt") ist bei JEDER tatsaechlichen deleted_at-
  // Aenderung erlaubt -- ein echter NULL-Uebergang wird nur fuer die
  // umgekehrte, gefaehrlichere Richtung (false -> true) verlangt.
  //
  // .select("id") + Zeilenzahl-Pruefung (Fix-Runde 1, Important 2): ohne
  // sie meldet ein .update().eq() Erfolg, selbst wenn RLS die Zeile
  // herausgefiltert hat (falsche Tenant, nicht existente id, oder eine
  // Person ohne Loesch-Autoritaet ueber genau diese Notiz) -- 0 betroffene
  // Zeilen, kein Fehler von Postgres. Gleiches Muster wie
  // deleteNoteFolder/restoreNoteFolder.
  const { data: updated, error } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .update({
      deleted_at: new Date().toISOString(),
      updated_by: ctx.userId,
      trashed_by_folder_cascade: false,
    })
    .eq("id", input.noteId)
    .select("id");

  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!updated || updated.length === 0) return { ok: false, error: "not_found_or_forbidden" };
  revalidatePath(Routes.notes.root);
  return { ok: true };
}

export async function restoreNote(input: { noteId: string }): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.noteId)) return { ok: false, error: "invalid_id" };

  // trashed_by_folder_cascade ebenfalls zuruecksetzen: nach einem
  // eigenstaendigen Wiederherstellen ist der Papierkorb-Zustand vorbei, der
  // Marker soll dafuer nicht mehr "durch Kaskade entstanden" behaupten.
  //
  // .select("id") + Zeilenzahl-Pruefung (Fix-Runde 1, Important 2, gleiche
  // Begruendung wie bei deleteNote oben).
  const { data: updated, error } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .update({ deleted_at: null, updated_by: ctx.userId, trashed_by_folder_cascade: false })
    .eq("id", input.noteId)
    .select("id");

  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!updated || updated.length === 0) return { ok: false, error: "not_found_or_forbidden" };
  revalidatePath(Routes.notes.root);
  return { ok: true };
}

export async function createNoteVersion(input: {
  noteId: string;
  label?: string;
}): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.noteId)) return { ok: false, error: "invalid_id" };

  const { data: note, error: readError } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .select("ydoc_state, content_html, content_text, editor_kind")
    .eq("id", input.noteId)
    .single();
  if (readError || !note) {
    return { ok: false, error: readError ? mapNotesDbError(readError) : "not_found" };
  }

  const isManual = typeof input.label === "string" && input.label.trim().length > 0;

  // created_by ausschliesslich serverseitig (ctx.userId aus der Session) --
  // niemals vom Aufrufer uebernehmen. Ein Aufrufer koennte sonst eine
  // Version auf einer fremden Notiz platzieren und sie deren Eigentuemer
  // zuschreiben (und created_at faelschen, gaebe es dafuer einen
  // Client-Wert -- es gibt keinen, die Spalte hat einen Server-Default).
  const { error: insertError } = await ctx.supabase
    .schema("notes")
    .from("note_versions")
    .insert({
      tenant_id: ctx.tenantId,
      note_id: input.noteId,
      label: isManual ? input.label!.trim() : null,
      is_manual: isManual,
      content_html: note.content_html,
      content_text: note.content_text,
      ydoc_state: note.ydoc_state,
      // Ohne das Format neben dem Schnappschuss waere nach dem
      // Wiederherstellen nicht mehr entscheidbar, wie die zurueckgeschriebenen
      // Bytes zu lesen sind.
      editor_kind: note.editor_kind,
      created_by: ctx.userId,
    });
  if (insertError) return { ok: false, error: mapNotesDbError(insertError) };

  const { data: all, error: listError } = await ctx.supabase
    .schema("notes")
    .from("note_versions")
    .select("id, is_manual, created_at")
    .eq("note_id", input.noteId);
  if (listError) return { ok: false, error: mapNotesDbError(listError) };

  const prune = selectVersionsToPrune(
    (all ?? []) as { id: string; is_manual: boolean; created_at: string }[],
  );
  if (prune.length > 0) {
    await ctx.supabase.schema("notes").from("note_versions").delete().in("id", prune);
  }

  return { ok: true };
}

export async function restoreNoteVersion(input: {
  noteId: string;
  versionId: string;
}): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.noteId) || !isUuid(input.versionId)) return { ok: false, error: "invalid_id" };

  // WICHTIG (Fix-Runde 1, Important 1): die Zielversion MUSS gelesen werden,
  // BEVOR irgendetwas sie prunen kann. createNoteVersion() weiter unten legt
  // eine neue automatische Sicherheits-Version an und prunt dabei
  // automatische Versionen oberhalb des Limits (NOTES_AUTO_VERSION_LIMIT).
  // In der urspruenglichen Reihenfolge (erst sichern, dann lesen) fuehrte
  // das an genau der Grenze (50 vorhandene automatische Versionen) dazu,
  // dass das Sichern die 51. automatische Version anlegte, das Pruning
  // sofort die AELTESTE automatische Version entfernte -- und genau DAS war
  // reproduzierbar die hier angeforderte Zielversion, wenn sie die aelteste
  // war. Die anschliessende Suche schlug dann mit "not_found" fehl, obwohl
  // die Version eine Sekunde zuvor noch anklickbar in der Liste stand. Der
  // Inhalt wird deshalb jetzt VOR dem Sicherheits-Snapshot in den Speicher
  // geholt (`version`-Variable) -- ob die zugrundeliegende Versionszeile
  // DANACH durch das Pruning entfernt wird, ist fuer diese Funktion
  // irrelevant, weil sie nicht erneut gelesen wird.
  const { data: version, error: readError } = await ctx.supabase
    .schema("notes")
    .from("note_versions")
    .select("ydoc_state, content_html, content_text, editor_kind")
    .eq("id", input.versionId)
    .eq("note_id", input.noteId)
    .single();
  if (readError || !version) {
    return { ok: false, error: readError ? mapNotesDbError(readError) : "not_found" };
  }

  // Erst DANACH den aktuellen Stand sichern -- Wiederherstellen darf nichts
  // vernichten. Der neue Versionseintrag traegt created_by/created_at
  // serverseitig aus createNoteVersion, nicht von hier.
  const saved = await createNoteVersion({ noteId: input.noteId });
  if (!saved.ok) return saved;

  // .select("id") + Zeilenzahl-Pruefung (Fix-Runde 1, Important 2): die
  // beiden SELECTs oben (Zielversion, indirekt auch createNoteVersion)
  // decken nur die LESE-Schwelle ab (effective_permission <> 'none'), nicht
  // die SCHREIB-Schwelle (= 'write'). Ohne diese Pruefung wuerde eine
  // Person mit blosser Lesefreigabe { ok: true } erhalten, waehrend das
  // Ueberschreiben der Notiz lautlos an RLS scheiterte.
  const { data: updated, error } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .update({
      ydoc_state: version.ydoc_state,
      content_html: version.content_html,
      content_text: version.content_text,
      // Muss mitwandern: sonst behauptet die Notiz weiter 'blocksuite',
      // waehrend in ydoc_state ein TipTap-Schnappschuss liegt (moeglich, wenn
      // eine Notiz Versionen aus beiden Zeitaltern hat).
      editor_kind: version.editor_kind,
      updated_by: ctx.userId,
    })
    .eq("id", input.noteId)
    .select("id");

  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!updated || updated.length === 0) return { ok: false, error: "not_found_or_forbidden" };
  revalidatePath(Routes.notes.root);
  return { ok: true };
}

/**
 * Laedt eine Datei als Anhang einer Notiz hoch: Speicher zuerst, dann die
 * Zeile -- schlaegt der Zeileneintrag fehl, wird das bereits hochgeladene
 * Objekt wieder entfernt (keine verwaisten Bytes, kein halber Zustand).
 *
 * Speicheroperationen auf dem "notes"-Bucket laufen ueber den
 * Service-Role-Client (createServiceRoleClient), NICHT ueber ctx.supabase:
 * der Bucket hat absichtlich keine storage.objects-Policy (Migration
 * 20260801100200_notes_permissions.sql, Abschnitt 4 -- "Auslieferung laeuft
 * ueber eine rechtepruefende Route, nicht ueber direkten Bucket-Zugriff").
 * Gegen die Entwicklungsdatenbank verifiziert: fuer bucket_id = 'notes'
 * existiert in storage.objects keine einzige Policy fuer die Rolle
 * "authenticated" -- mit RLS aktiv (aber nicht erzwungen fuer den
 * Tabellenbesitzer) bedeutet das "kein Zugriff", ausser fuer service_role
 * (rolbypassrls = true). Genau WEIL Speicherzugriffe damit an keine
 * RLS-Pruefung mehr gebunden sind, MUSS diese Funktion das Schreibrecht
 * SELBST pruefen, BEVOR ueberhaupt ein Byte in den Speicher geht (siehe
 * effective_permission-Aufruf unten, Review-Befund Fix-Runde 1: ohne diesen
 * Aufruf haette eine Person ganz ohne Rechte an einer fremden Notiz bis zu
 * NOTES_ATTACHMENT_MAX_BYTES Service-Role-Schreibzugriffe pro Versuch
 * erzwingen koennen, weil die Anzahl-Abfrage darunter fuer eine unsichtbare
 * Notiz lediglich 0 zurueckliefert -- kein Fehler -- und checkAttachment
 * anschliessend anstandslos durchlaeuft).
 */
export async function uploadNoteAttachment(
  formData: FormData,
): Promise<{ ok: true; id: string; url: string } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;

  const noteId = formData.get("noteId");
  const file = formData.get("file");
  if (typeof noteId !== "string" || !isUuid(noteId) || !(file instanceof File)) {
    return { ok: false, error: "invalid_input" };
  }

  // Vor jeder Datenbank-/Speicheroperation: Dateiname und Groesse pruefen.
  // Ohne diese Pruefung liefe eine 256-Zeichen-Datei oder eine 0-Byte-Datei
  // erst durch Speicher-Upload und Zeileneinfuegen, um danach an der
  // CHECK-Constraint aus 20260801100000_notes_core.sql zu scheitern --
  // mapNotesDbError faellt fuer diesen (bisher nicht abgebildeten) Fall auf
  // den rohen Postgres-Text zurueck, UND das Speicherobjekt waere zu diesem
  // Zeitpunkt schon angelegt (Aufraeumen zwar vorhanden, aber unnoetig).
  const fileName = file.name.trim();
  if (fileName.length === 0 || fileName.length > NOTES_ATTACHMENT_FILE_NAME_MAX_LENGTH) {
    return { ok: false, error: "invalid_file_name" };
  }
  if (file.size <= 0) {
    return { ok: false, error: "invalid_file_size" };
  }

  // Schreibrecht-Pruefung VOR jedem Speicherzugriff (siehe Funktionskommentar
  // oben): dieselbe Funktion, die auch die INSERT-Policy
  // notes_note_attachments_insert auswertet, hier aber explizit ueber den
  // anfragegebundenen (RLS-unterworfenen) Client aufgerufen -- lange bevor
  // die Datenbankzeile ueberhaupt existiert. notes.effective_permission ist
  // eine der acht an "authenticated" vergebenen Funktionen (Migration
  // 20260801100100_notes_rls.sql), direkt per RPC aufrufbar.
  const { data: permission, error: permissionError } = await ctx.supabase
    .schema("notes")
    .rpc("effective_permission", { p_note_id: noteId });
  if (permissionError) return { ok: false, error: mapNotesDbError(permissionError) };
  if (permission !== "write") return { ok: false, error: "forbidden" };

  const { count, error: countError } = await ctx.supabase
    .schema("notes")
    .from("note_attachments")
    .select("id", { count: "exact", head: true })
    .eq("note_id", noteId);
  if (countError) return { ok: false, error: mapNotesDbError(countError) };
  // count ist nur bei einem Fehler null, und der ist oben bereits behandelt --
  // ein stillschweigendes "?? 0" wuerde die 20-Anhaenge-Grenze in genau dem
  // Fall aufheben, in dem PostgREST aus irgendeinem Grund keine Zahl liefert
  // (Review-Befund Fix-Runde 1).
  if (count === null) return { ok: false, error: "count_failed" };

  // Reihenfolge (Anzahl, dann Groesse, dann Typ) kommt unveraendert aus
  // checkAttachment -- sie ist dort per Test festgeschrieben und der Grund
  // wird der ablehnenden Person angezeigt (Auftragsvorgabe Task 10).
  const verdict = checkAttachment({
    sizeBytes: file.size,
    mimeType: file.type,
    existingCount: count,
  });
  if (!verdict.ok) return { ok: false, error: verdict.reason };

  // Die Anhang-id wird HIER erzeugt statt der Datenbank ueberlassen: sie
  // dient sofort als dritter Baustein des Speicherobjekt-Pfads (siehe
  // noteAttachmentObjectPath, importiert aus @/lib/notes/attachment-storage).
  // Ein expliziter Insert mit vorgegebener id ist zulaessig -- der
  // Identitaets-Trigger greift nur bei UPDATE.
  const attachmentId = crypto.randomUUID();
  const objectPath = noteAttachmentObjectPath(ctx.tenantId, noteId, attachmentId);
  const storagePath = `${NOTES_ATTACHMENTS_BUCKET}/${objectPath}`;

  const storage = await createServiceRoleClient();
  const { error: uploadError } = await storage.storage
    .from(NOTES_ATTACHMENTS_BUCKET)
    .upload(objectPath, file, { contentType: file.type, upsert: false });
  if (uploadError) return { ok: false, error: uploadError.message };

  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("note_attachments")
    .insert({
      id: attachmentId,
      tenant_id: ctx.tenantId,
      note_id: noteId,
      file_name: fileName,
      mime_type: file.type,
      size_bytes: file.size,
      // Nur zu Dokumentationszwecken in der Zeile gespeichert -- fuer die
      // Auslieferung/das Loeschen wird dieser Wert nie zurueckgelesen (siehe
      // Kommentar an noteAttachmentObjectPath in @/lib/notes/attachment-storage).
      storage_path: storagePath,
      uploaded_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    // Aufraeumen: kein halber Zustand, wenn die Zeile nicht angelegt werden
    // konnte (z. B. RLS-Ablehnung, obwohl die Anzahl-Pruefung oben schon
    // durchgelaufen war -- Wettlaufsituation mit einem parallelen Upload).
    await storage.storage.from(NOTES_ATTACHMENTS_BUCKET).remove([objectPath]);
    return { ok: false, error: error ? mapNotesDbError(error) : "insert_failed" };
  }

  const id = data.id as string;
  // Ohne diese Revalidierung blieb die eben gebaute Anhang-Liste (Finding 3,
  // Ganzheits-Review) auf dem Stand des letzten vollen Seitenaufrufs haengen
  // -- ein frisch hochgeladener Anhang erschien nirgendwo, bis die Seite neu
  // geladen wurde, obwohl Speicher und Zeile bereits angelegt waren. Gleiches
  // Muster wie createNote/saveNoteUpdate weiter oben.
  revalidatePath(Routes.notes.root);
  return { ok: true, id, url: `/api/notes/attachments/${id}` };
}

/**
 * Loescht einen Notiz-Anhang: die Datenbankzeile zuerst (RLS-Autoritaet
 * notes.can_delete_note_content, dieselbe wie fuer das Loeschen der Notiz
 * selbst -- Review-Runde 9), danach best-effort das Speicherobjekt. Die
 * Zeilenzahl-Pruefung nach dem DELETE folgt demselben Muster wie
 * deleteNoteFolder/deleteNote weiter oben: ein RLS-ausgeschlossenes DELETE
 * betrifft 0 Zeilen ohne Fehler, das waere sonst als Erfolg fehlinterpretiert
 * worden.
 */
export async function deleteNoteAttachment(input: { attachmentId: string }): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.attachmentId)) return { ok: false, error: "invalid_id" };

  const { data: deleted, error } = await ctx.supabase
    .schema("notes")
    .from("note_attachments")
    .delete()
    .eq("id", input.attachmentId)
    .select("id, tenant_id, note_id");
  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!deleted || deleted.length === 0) return { ok: false, error: "not_found_or_forbidden" };

  // tenant_id/note_id kommen aus der DELETE-Antwort (der Zeile selbst),
  // nicht aus storage_path -- derselbe Grund wie beim Hochladen: der
  // Speicherpfad wird berechnet, nie aus der beschreibbaren Spalte gelesen.
  const row = deleted[0] as { id: string; tenant_id: string; note_id: string };
  const objectPath = noteAttachmentObjectPath(row.tenant_id, row.note_id, row.id);

  const storage = await createServiceRoleClient();
  // Best-effort: ein bereits fehlendes Objekt (z. B. Altbestand ohne
  // erfolgreichen Upload) darf das Loeschen der Zeile nicht rueckgaengig
  // machen -- die Zeile ist zu diesem Zeitpunkt bereits weg.
  await storage.storage.from(NOTES_ATTACHMENTS_BUCKET).remove([objectPath]);

  // Gleicher Grund wie in uploadNoteAttachment oben (Finding 3): ohne diese
  // Revalidierung bliebe ein geloeschter Anhang in der Liste sichtbar, bis
  // die Seite neu geladen wird.
  revalidatePath(Routes.notes.root);
  return { ok: true };
}

/**
 * Liest die Versionsgeschichte einer Notiz (Task 13, Papierkorb- und
 * Versionen-Oberflaeche). Reine Lese-Aktion -- deshalb kein
 * requireWriteContext(), nur Anmeldung wird geprueft. Wer die zugehoerige
 * Notiz sehen darf, darf auch ihre Versionsliste sehen: notes_note_versions_select
 * (Migration 20260801100100_notes_rls.sql) verlangt genau
 * notes.effective_permission(note_id) <> 'none' -- dieselbe Schwelle, unter
 * der die Notiz selbst lesbar ist. Diese Aktion fuegt bewusst keine
 * zusaetzliche, engere Pruefung hinzu: RLS ist hier bereits die vollstaendige
 * Autoritaet, eine App-seitige Kopie der Regel wuerde nur auseinanderlaufen
 * koennen.
 */
export async function listNoteVersions(
  input: { noteId: string },
): Promise<{ ok: true; items: NoteVersionRow[] } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!isUuid(input.noteId)) return { ok: false, error: "invalid_id" };

  const { data, error } = await supabase
    .schema("notes")
    .from("note_versions")
    .select("id, note_id, label, is_manual, created_at, created_by")
    .eq("note_id", input.noteId)
    .order("created_at", { ascending: false });

  if (error) return { ok: false, error: mapNotesDbError(error) };
  return { ok: true, items: (data ?? []) as NoteVersionRow[] };
}

export async function listNoteLinks(
  input: { noteId: string },
): Promise<{ ok: true; items: NoteLinkRow[] } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!isUuid(input.noteId)) return { ok: false, error: "invalid_id" };

  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false, error: "tenant" };

  const { data, error } = await supabase
    .schema("notes")
    .from("note_links")
    .select("id, note_id, entity_type, entity_id, created_at")
    .eq("note_id", input.noteId)
    .order("created_at", { ascending: true });
  if (error) return { ok: false, error: mapNotesDbError(error) };

  const rows = (data ?? []) as Array<{
    id: string;
    note_id: string;
    entity_type: string;
    entity_id: string;
    created_at: string;
  }>;

  const items: NoteLinkRow[] = [];
  for (const row of rows) {
    const type = isNoteLinkEntityType(row.entity_type) ? row.entity_type : null;
    const label = type
      ? await fetchNoteLinkDisplayLabel(supabase, tenantId, type, row.entity_id)
      : null;
    items.push({ ...row, label });
  }
  return { ok: true, items };
}

export async function listNotesLinkedToEntity(
  input: { entityType: string; entityId: string },
): Promise<
  | { ok: true; items: Array<{ id: string; title: string }>; canWrite: boolean }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!isNoteLinkEntityType(input.entityType)) return { ok: false, error: "invalid_entity_type" };
  if (!isUuid(input.entityId)) return { ok: false, error: "invalid_id" };

  const canWrite = await hasPermission(supabase, PERMISSION_KEYS.NOTES_WRITE);

  const { data: links, error } = await supabase
    .schema("notes")
    .from("note_links")
    .select("note_id")
    .eq("entity_type", input.entityType)
    .eq("entity_id", input.entityId);
  if (error) return { ok: false, error: mapNotesDbError(error) };

  const noteIds = Array.from(new Set((links ?? []).map((l) => l.note_id as string)));
  if (noteIds.length === 0) return { ok: true, items: [], canWrite };

  const { data: notes, error: notesError } = await supabase
    .schema("notes")
    .from("notes")
    .select("id, title, deleted_at")
    .in("id", noteIds)
    .is("deleted_at", null);
  if (notesError) return { ok: false, error: mapNotesDbError(notesError) };

  return {
    ok: true,
    canWrite,
    items: (notes ?? []).map((n) => ({
      id: n.id as string,
      title: ((n.title as string) || "").trim() || "",
    })),
  };
}

export async function searchNoteLinkCandidates(input: {
  entityType: string;
  query?: string;
}): Promise<{ ok: true; items: Array<{ id: string; label: string }> } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isNoteLinkEntityType(input.entityType)) return { ok: false, error: "invalid_entity_type" };

  const items = await fetchNoteLinkCandidates(
    ctx.supabase,
    ctx.tenantId,
    input.entityType as NoteLinkEntityType,
    input.query,
  );
  return { ok: true, items };
}

export async function createNoteLink(input: {
  noteId: string;
  entityType: string;
  entityId: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.noteId) || !isUuid(input.entityId)) return { ok: false, error: "invalid_id" };
  if (!isNoteLinkEntityType(input.entityType)) return { ok: false, error: "invalid_entity_type" };

  const { data: note, error: noteError } = await ctx.supabase
    .schema("notes")
    .from("notes")
    .select("id, deleted_at")
    .eq("id", input.noteId)
    .maybeSingle();
  if (noteError) return { ok: false, error: mapNotesDbError(noteError) };
  if (!note || note.deleted_at) return { ok: false, error: "not_found_or_forbidden" };

  const verified = await verifyNoteLinkTargetExists(
    ctx.supabase,
    ctx.tenantId,
    input.entityType,
    input.entityId,
  );
  if (!verified.ok) return { ok: false, error: "target_not_found" };

  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("note_links")
    .insert({
      tenant_id: ctx.tenantId,
      note_id: input.noteId,
      entity_type: input.entityType,
      entity_id: input.entityId,
      created_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { ok: false, error: "link_exists" };
    return { ok: false, error: mapNotesDbError(error) };
  }
  if (!data) return { ok: false, error: "insert_failed" };

  revalidatePath(Routes.notes.root);
  return { ok: true, id: data.id as string };
}

export async function deleteNoteLink(input: { linkId: string }): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.linkId)) return { ok: false, error: "invalid_id" };

  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("note_links")
    .delete()
    .eq("id", input.linkId)
    .select("id");
  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!data || data.length === 0) return { ok: false, error: "not_found_or_forbidden" };

  revalidatePath(Routes.notes.root);
  return { ok: true };
}

export async function createNoteAndLink(input: {
  entityType: string;
  entityId: string;
  folderId?: string;
  title?: string;
}): Promise<{ ok: true; noteId: string; linkId: string } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isNoteLinkEntityType(input.entityType)) return { ok: false, error: "invalid_entity_type" };
  if (!isUuid(input.entityId)) return { ok: false, error: "invalid_id" };

  const verified = await verifyNoteLinkTargetExists(
    ctx.supabase,
    ctx.tenantId,
    input.entityType,
    input.entityId,
  );
  if (!verified.ok) return { ok: false, error: "target_not_found" };

  let folderId = input.folderId ?? null;
  if (folderId && !isUuid(folderId)) return { ok: false, error: "invalid_id" };

  if (!folderId) {
    const { data: personalRoot } = await ctx.supabase
      .schema("notes")
      .from("folders")
      .select("id")
      .eq("scope", "personal")
      .eq("owner_id", ctx.userId)
      .is("parent_id", null)
      .is("deleted_at", null)
      .order("sort_order", { ascending: true })
      .limit(1)
      .maybeSingle();
    folderId = (personalRoot?.id as string | undefined) ?? null;
  }

  if (!folderId) {
    const { data: createdFolder, error: folderError } = await ctx.supabase
      .schema("notes")
      .from("folders")
      .insert({
        tenant_id: ctx.tenantId,
        parent_id: null,
        scope: "personal",
        owner_id: ctx.userId,
        name: "Meine Notizen",
        created_by: ctx.userId,
        updated_by: ctx.userId,
      })
      .select("id")
      .single();
    if (folderError || !createdFolder) {
      return { ok: false, error: folderError ? mapNotesDbError(folderError) : "insert_failed" };
    }
    folderId = createdFolder.id as string;
  }

  const noteResult = await createNote({
    folderId,
    title: input.title,
  });
  if (!noteResult.ok) return noteResult;

  const linkResult = await createNoteLink({
    noteId: noteResult.id,
    entityType: input.entityType,
    entityId: input.entityId,
  });
  if (!linkResult.ok) return linkResult;

  return { ok: true, noteId: noteResult.id, linkId: linkResult.id };
}

export async function searchNotesForLink(input: {
  query?: string;
  folderId?: string;
}): Promise<{ ok: true; items: Array<{ id: string; title: string }> } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (input.folderId && !isUuid(input.folderId)) return { ok: false, error: "invalid_id" };

  const q = (input.query ?? "").trim();
  let req = ctx.supabase
    .schema("notes")
    .from("notes")
    .select("id, title")
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(40);
  if (input.folderId) req = req.eq("folder_id", input.folderId);
  if (q.length > 0) req = req.ilike("title", `%${q}%`);

  const { data, error } = await req;
  if (error) return { ok: false, error: mapNotesDbError(error) };
  return {
    ok: true,
    items: (data ?? []).map((n) => ({
      id: n.id as string,
      title: ((n.title as string) || "").trim() || "",
    })),
  };
}

async function resolveLinkLabels(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  rows: Array<{ entity_type: string; entity_id: string }>,
): Promise<Array<string | null>> {
  const labels: Array<string | null> = [];
  for (const row of rows) {
    const type = isNoteLinkEntityType(row.entity_type) ? row.entity_type : null;
    labels.push(
      type ? await fetchNoteLinkDisplayLabel(supabase, tenantId, type, row.entity_id) : null,
    );
  }
  return labels;
}

export async function listFolderLinks(
  input: { folderId: string },
): Promise<{ ok: true; items: FolderLinkRow[] } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!isUuid(input.folderId)) return { ok: false, error: "invalid_id" };

  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false, error: "tenant" };

  const { data, error } = await supabase
    .schema("notes")
    .from("folder_links")
    .select("id, folder_id, entity_type, entity_id, created_at")
    .eq("folder_id", input.folderId)
    .order("created_at", { ascending: true });
  if (error) return { ok: false, error: mapNotesDbError(error) };

  const rows = (data ?? []) as Array<{
    id: string;
    folder_id: string;
    entity_type: string;
    entity_id: string;
    created_at: string;
  }>;
  const labels = await resolveLinkLabels(supabase, tenantId, rows);
  return {
    ok: true,
    items: rows.map((row, index) => ({ ...row, label: labels[index] ?? null })),
  };
}

export async function createFolderLink(input: {
  folderId: string;
  entityType: string;
  entityId: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.folderId) || !isUuid(input.entityId)) return { ok: false, error: "invalid_id" };
  if (!isNoteLinkEntityType(input.entityType)) return { ok: false, error: "invalid_entity_type" };

  const { data: folder, error: folderError } = await ctx.supabase
    .schema("notes")
    .from("folders")
    .select("id, deleted_at")
    .eq("id", input.folderId)
    .maybeSingle();
  if (folderError) return { ok: false, error: mapNotesDbError(folderError) };
  if (!folder) return { ok: false, error: "not_found_or_forbidden" };
  if (folder.deleted_at) return { ok: false, error: "not_found_or_forbidden" };

  const verified = await verifyNoteLinkTargetExists(
    ctx.supabase,
    ctx.tenantId,
    input.entityType,
    input.entityId,
  );
  if (!verified.ok) return { ok: false, error: "target_not_found" };

  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("folder_links")
    .insert({
      tenant_id: ctx.tenantId,
      folder_id: input.folderId,
      entity_type: input.entityType,
      entity_id: input.entityId,
      created_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { ok: false, error: "link_exists" };
    return { ok: false, error: mapNotesDbError(error) };
  }
  if (!data) return { ok: false, error: "insert_failed" };

  revalidatePath(Routes.notes.root);
  return { ok: true, id: data.id as string };
}

export async function deleteFolderLink(input: { linkId: string }): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.linkId)) return { ok: false, error: "invalid_id" };

  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("folder_links")
    .delete()
    .eq("id", input.linkId)
    .select("id");
  if (error) return { ok: false, error: mapNotesDbError(error) };
  if (!data || data.length === 0) return { ok: false, error: "not_found_or_forbidden" };

  revalidatePath(Routes.notes.root);
  return { ok: true };
}

export async function searchFoldersForLink(input: {
  query?: string;
}): Promise<{ ok: true; items: Array<{ id: string; name: string }> } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;

  const q = (input.query ?? "").trim();
  let req = ctx.supabase
    .schema("notes")
    .from("folders")
    .select("id, name")
    .is("deleted_at", null)
    .order("name", { ascending: true })
    .limit(40);
  if (q.length > 0) req = req.ilike("name", `%${q}%`);

  const { data, error } = await req;
  if (error) return { ok: false, error: mapNotesDbError(error) };
  return {
    ok: true,
    items: (data ?? []).map((folder) => ({
      id: folder.id as string,
      name: ((folder.name as string) || "").trim() || "",
    })),
  };
}

export async function listEntityLinkedItems(input: {
  entityType: string;
  entityId: string;
}): Promise<
  | {
      ok: true;
      folders: Array<{ id: string; name: string }>;
      einzelnotizen: Array<{ id: string; title: string; folderId: string }>;
      canWrite: boolean;
    }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!isNoteLinkEntityType(input.entityType)) return { ok: false, error: "invalid_entity_type" };
  if (!isUuid(input.entityId)) return { ok: false, error: "invalid_id" };

  const canWrite = await hasPermission(supabase, PERMISSION_KEYS.NOTES_WRITE);

  const [{ data: folderLinks, error: folderLinksError }, { data: noteLinks, error: noteLinksError }] =
    await Promise.all([
      supabase
        .schema("notes")
        .from("folder_links")
        .select("folder_id")
        .eq("entity_type", input.entityType)
        .eq("entity_id", input.entityId),
      supabase
        .schema("notes")
        .from("note_links")
        .select("note_id")
        .eq("entity_type", input.entityType)
        .eq("entity_id", input.entityId),
    ]);
  if (folderLinksError) return { ok: false, error: mapNotesDbError(folderLinksError) };
  if (noteLinksError) return { ok: false, error: mapNotesDbError(noteLinksError) };

  const folderIds = Array.from(
    new Set((folderLinks ?? []).map((row) => row.folder_id as string)),
  );
  const noteIds = Array.from(new Set((noteLinks ?? []).map((row) => row.note_id as string)));

  const folders: Array<{ id: string; name: string }> = [];
  if (folderIds.length > 0) {
    const { data, error } = await supabase
      .schema("notes")
      .from("folders")
      .select("id, name")
      .in("id", folderIds)
      .is("deleted_at", null);
    if (error) return { ok: false, error: mapNotesDbError(error) };
    for (const row of data ?? []) {
      folders.push({
        id: row.id as string,
        name: ((row.name as string) || "").trim() || "",
      });
    }
  }

  const notes: Array<{ id: string; title: string; folderId: string }> = [];
  if (noteIds.length > 0) {
    const { data, error } = await supabase
      .schema("notes")
      .from("notes")
      .select("id, title, folder_id")
      .in("id", noteIds)
      .is("deleted_at", null);
    if (error) return { ok: false, error: mapNotesDbError(error) };
    for (const row of data ?? []) {
      notes.push({
        id: row.id as string,
        title: ((row.title as string) || "").trim() || "",
        folderId: row.folder_id as string,
      });
    }
  }

  const grouped = groupLinkedNotesForEntity(folders, notes);
  return { ok: true, canWrite, ...grouped };
}

export async function listLinkedSubjectIds(): Promise<
  { ok: true; folderIds: string[]; noteIds: string[] } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  const [{ data: folderRows, error: folderError }, { data: noteRows, error: noteError }] =
    await Promise.all([
      supabase.schema("notes").from("folder_links").select("folder_id"),
      supabase.schema("notes").from("note_links").select("note_id"),
    ]);
  if (folderError) return { ok: false, error: mapNotesDbError(folderError) };
  if (noteError) return { ok: false, error: mapNotesDbError(noteError) };

  return {
    ok: true,
    folderIds: Array.from(new Set((folderRows ?? []).map((row) => row.folder_id as string))),
    noteIds: Array.from(new Set((noteRows ?? []).map((row) => row.note_id as string))),
  };
}

export type NoteSharePerson = { id: string; label: string };

export type NoteShareListItem = {
  id: string;
  granteeId: string | null;
  granteeLabel: string;
  permission: "read" | "write";
};

export async function listNoteShareCandidates(): Promise<
  { ok: true; people: NoteSharePerson[] } | { ok: false; error: string }
> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  const { data, error } = await ctx.supabase
    .from("profiles")
    .select("id, display_name, email")
    .eq("tenant_id", ctx.tenantId)
    .order("display_name");
  if (error) return { ok: false, error: mapNotesDbError(error) };
  const people = (data ?? [])
    .filter((row) => row.id !== ctx.userId)
    .map((row) => ({
      id: row.id as string,
      label: ((row.display_name as string | null)?.trim() || (row.email as string | null) || row.id) as string,
    }));
  return { ok: true, people };
}

export async function listNoteShares(input: {
  targetType: "folder" | "note";
  targetId: string;
}): Promise<{ ok: true; shares: NoteShareListItem[] } | { ok: false; error: string }> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.targetId)) return { ok: false, error: "invalid_id" };
  const { data, error } = await ctx.supabase
    .schema("notes")
    .from("shares")
    .select("id, grantee_type, grantee_id, permission")
    .eq("target_type", input.targetType)
    .eq("target_id", input.targetId);
  if (error) return { ok: false, error: mapNotesDbError(error) };
  const userIds = (data ?? [])
    .filter((row) => row.grantee_type === "user" && row.grantee_id)
    .map((row) => row.grantee_id as string);
  const labels = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await ctx.supabase
      .from("profiles")
      .select("id, display_name, email")
      .in("id", userIds);
    for (const p of profiles ?? []) {
      labels.set(
        p.id as string,
        ((p.display_name as string | null)?.trim() || (p.email as string | null) || p.id) as string,
      );
    }
  }
  return {
    ok: true,
    shares: (data ?? [])
      .filter((row) => row.grantee_type === "user")
      .map((row) => ({
        id: row.id as string,
        granteeId: (row.grantee_id as string | null) ?? null,
        granteeLabel: labels.get(row.grantee_id as string) ?? (row.grantee_id as string),
        permission: row.permission === "write" ? "write" : "read",
      })),
  };
}

export async function upsertNoteShare(input: {
  targetType: "folder" | "note";
  targetId: string;
  granteeUserId: string;
  permission: "read" | "write";
}): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.targetId) || !isUuid(input.granteeUserId)) return { ok: false, error: "invalid_id" };
  const permission = input.permission === "write" ? "write" : "read";
  const { data: existing } = await ctx.supabase
    .schema("notes")
    .from("shares")
    .select("id")
    .eq("target_type", input.targetType)
    .eq("target_id", input.targetId)
    .eq("grantee_type", "user")
    .eq("grantee_id", input.granteeUserId)
    .maybeSingle();
  if (existing?.id) {
    const { error } = await ctx.supabase
      .schema("notes")
      .from("shares")
      .update({ permission })
      .eq("id", existing.id);
    if (error) return { ok: false, error: mapNotesDbError(error) };
  } else {
    const { error } = await ctx.supabase.schema("notes").from("shares").insert({
      tenant_id: ctx.tenantId,
      target_type: input.targetType,
      target_id: input.targetId,
      grantee_type: "user",
      grantee_id: input.granteeUserId,
      permission,
      created_by: ctx.userId,
    });
    if (error) return { ok: false, error: mapNotesDbError(error) };
  }
  revalidatePath(Routes.notes.root);
  return { ok: true };
}

export async function deleteNoteShare(input: { shareId: string }): Promise<ActionResult> {
  const ctx = await requireWriteContext();
  if (!ctx.ok) return ctx;
  if (!isUuid(input.shareId)) return { ok: false, error: "invalid_id" };
  const { error } = await ctx.supabase.schema("notes").from("shares").delete().eq("id", input.shareId);
  if (error) return { ok: false, error: mapNotesDbError(error) };
  revalidatePath(Routes.notes.root);
  return { ok: true };
}
