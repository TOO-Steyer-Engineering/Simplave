/**
 * Blob-Speicher des BlockSuite-Editors -- Lesen und Schreiben eingefuegter
 * Bilder, mit Rechtepruefung bei JEDEM Zugriff.
 *
 * Gleiches Sicherheitsmodell wie die Anhangs-Route
 * (src/app/api/notes/attachments/[attachmentId]/route.ts), inklusive der
 * Begruendungen dort:
 *
 *   * Keine signierten Speicher-Links. Ein weitergegebener Link waere ein
 *     Umgehungsweg um das Freigabemodell -- diese Route ist die einzige Tuer
 *     zu den Bytes.
 *   * Speicherzugriffe laufen ueber den Service-Role-Client, weil der Bucket
 *     "notes" absichtlich KEINE storage.objects-Policy hat. Genau WEIL damit
 *     auf Speicherebene nicht mehr geprueft wird, MUSS diese Route die
 *     Berechtigung selbst pruefen, bevor ein Byte fliesst.
 *   * Der Speicherpfad wird ausschliesslich aus tenant_id (aus der Notizzeile
 *     gelesen, nicht vom Aufrufer), note_id und dem validierten Schluessel
 *     berechnet.
 *
 * Unterschied zur Anhangs-Route: es gibt keine Tabellenzeile je Blob, an der
 * RLS haengen koennte. Die Autoritaet ist deshalb die NOTIZ:
 *
 *   * GET  -- setzt Lesbarkeit der Notiz voraus. Geprueft ueber den
 *     anfragegebundenen (RLS-unterworfenen) Client: kommt die Notizzeile
 *     nicht zurueck, gibt es auch den Blob nicht (404, ununterscheidbar von
 *     "existiert nicht").
 *   * PUT  -- setzt Schreibrecht voraus, geprueft ueber
 *     notes.effective_permission -- dieselbe Funktion, die auch
 *     uploadNoteAttachment vor jedem Speicherzugriff aufruft.
 *
 * Kein DELETE: BlockSuite loescht Blobs beim Entfernen eines Bildes nicht
 * zuverlaessig (ein rueckgaengig gemachtes Loeschen braucht sie wieder), und
 * ein verwaister Blob kostet nur Speicher. Ein Loeschweg, den der Editor
 * beilaeufig triggert, waere hier das groessere Risiko.
 */
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import {
  NOTES_ATTACHMENTS_BUCKET,
  isValidBlobKey,
  noteBlocksuiteBlobPath,
  resolveBlobContentType,
} from "@/lib/notes/blocksuite-blobs";
import { NOTES_ATTACHMENT_MAX_BYTES } from "@/lib/notes/types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RouteParams = { params: Promise<{ noteId: string; key: string }> };

/**
 * Liest die Notiz ueber den RLS-unterworfenen Client. Kommt keine Zeile
 * zurueck, ist die Notiz entweder nicht vorhanden oder nicht sichtbar --
 * beides muss nach aussen gleich aussehen.
 */
async function resolveNote(noteId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: 401 as const };

  const { data: note, error } = await supabase
    .schema("notes")
    .from("notes")
    .select("id, tenant_id")
    .eq("id", noteId)
    .maybeSingle();

  if (error) return { status: 500 as const };
  if (!note) return { status: 404 as const };

  return { status: 200 as const, supabase, tenantId: String(note.tenant_id) };
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { noteId, key } = await params;
  if (!UUID_RE.test(noteId) || !isValidBlobKey(key)) {
    return new Response("Not found", { status: 404 });
  }

  const resolved = await resolveNote(noteId);
  if (resolved.status !== 200) {
    return new Response(resolved.status === 401 ? "Unauthorized" : "Not found", {
      status: resolved.status,
    });
  }

  const storage = await createServiceRoleClient();
  const { data: blob, error } = await storage.storage
    .from(NOTES_ATTACHMENTS_BUCKET)
    .download(noteBlocksuiteBlobPath(resolved.tenantId, noteId, key));

  if (error || !blob) return new Response("Not found", { status: 404 });

  return new Response(blob.stream(), {
    headers: {
      "Content-Type": resolveBlobContentType(blob.type),
      // Der Schluessel ist ein Inhalts-Hash: derselbe Schluessel liefert
      // immer dieselben Bytes, deshalb ist dauerhaftes Zwischenspeichern
      // sicher. "private" haelt es beim Browser des Berechtigten -- eine
      // gemeinsame Zwischenablage duerfte das Freigabemodell nicht umgehen.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'",
    },
  });
}

export async function PUT(request: Request, { params }: RouteParams) {
  const { noteId, key } = await params;
  if (!UUID_RE.test(noteId) || !isValidBlobKey(key)) {
    return new Response("Not found", { status: 404 });
  }

  const resolved = await resolveNote(noteId);
  if (resolved.status !== 200) {
    return new Response(resolved.status === 401 ? "Unauthorized" : "Not found", {
      status: resolved.status,
    });
  }

  // Schreibrecht VOR jedem Speicherzugriff -- gleiche Reihenfolge und
  // gleiche Begruendung wie in uploadNoteAttachment.
  const { data: permission, error: permissionError } = await resolved.supabase
    .schema("notes")
    .rpc("effective_permission", { p_note_id: noteId });
  if (permissionError) return new Response("Error", { status: 500 });
  if (permission !== "write") return new Response("Forbidden", { status: 403 });

  const body = await request.arrayBuffer();
  if (body.byteLength === 0) return new Response("Empty", { status: 400 });
  if (body.byteLength > NOTES_ATTACHMENT_MAX_BYTES) {
    return new Response("Too large", { status: 413 });
  }

  // Der Content-Type des Aufrufers ist ein Wunsch, keine Tatsache. Was nicht
  // in der Erlaubnisliste steht, wird als application/octet-stream abgelegt
  // und spaeter auch so ausgeliefert -- ein als Bild deklariertes HTML kann
  // dadurch nicht als HTML zurueckkommen.
  const contentType = resolveBlobContentType(request.headers.get("content-type"));

  const storage = await createServiceRoleClient();
  const { error: uploadError } = await storage.storage
    .from(NOTES_ATTACHMENTS_BUCKET)
    .upload(noteBlocksuiteBlobPath(resolved.tenantId, noteId, key), body, {
      contentType,
      // Der Schluessel ist ein Inhalts-Hash: ein erneutes Hochladen desselben
      // Schluessels traegt zwangslaeufig denselben Inhalt. Ueberschreiben ist
      // deshalb unschaedlich und erspart ein Vorab-Existenz-Pruefen.
      upsert: true,
    });

  if (uploadError) return new Response("Error", { status: 500 });

  return new Response(null, { status: 204 });
}
