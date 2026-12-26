/**
 * Liefert einen Notiz-Anhang aus -- mit Rechtepruefung bei JEDEM Abruf.
 *
 * Bewusst keine signierten Speicher-Links: ein weitergegebener Link waere
 * sonst ein Umgehungsweg um das gesamte Freigabemodell (Auftragsvorgabe
 * Task 10). Aus demselben Grund wird der Speicherpfad hier NIE aus der
 * (vom Aufrufer beschreibbaren, ohne Constraint versehenen) storage_path-
 * Spalte gelesen -- er wird ausschliesslich aus tenant_id, note_id und der
 * Anhangs-id selbst berechnet (noteAttachmentObjectPath aus
 * @/lib/notes/attachment-storage, dieselbe Funktion wie beim Hochladen/
 * Loeschen in actions.ts -- eine zweite, lokale Kopie derselben Formel wuerde
 * ueber die Zeit auseinanderlaufen, Review-Befund Fix-Runde 1). Alle drei
 * Spalten sind fuer eine bestehende Zeile unveraenderlich: der
 * Identitaets-Trigger guard_note_attachment_identity_columns (Migration
 * 20260801100100_notes_rls.sql, Runde 9) verbietet UPDATE auf note_id/
 * tenant_id/id, und id ist ohnehin der Primaerschluessel. Ein direkt in der
 * Datenbank auf ein fremdes Objekt umgebogener storage_path-Wert kann die
 * Auslieferung dadurch nicht umlenken -- die Spalte wird fuer diese
 * Entscheidung nie gelesen.
 *
 * Rechtepruefung: die SELECT-Policy notes_note_attachments_select auf
 * notes.note_attachments laesst die Zeile nur durch, wenn
 * notes.effective_permission(note_id) fuer den anfragenden Benutzer
 * mindestens 'read' ergibt (Eigentuemer, notes.manage im Unternehmensbereich,
 * oder eine passende Freigabe). Kommt keine Zeile zurueck -- egal ob der
 * Anhang nicht existiert oder schlicht keine Berechtigung besteht -- meldet
 * diese Route in BEIDEN Faellen identisch 404, ohne Dateiname oder sonstigen
 * Inhalt preiszugeben.
 *
 * Speicheroperationen laufen ueber den Service-Role-Client
 * (createServiceRoleClient): der "notes"-Bucket hat absichtlich KEINE
 * storage.objects-Policy (Migration 20260801100200_notes_permissions.sql,
 * Abschnitt 4). Gegen die Entwicklungsdatenbank verifiziert: fuer
 * bucket_id = 'notes' existiert in storage.objects keine einzige Policy fuer
 * die Rolle "authenticated" -- mit aktivierter, aber fuer den
 * Tabellenbesitzer nicht erzwungener RLS bedeutet das "kein Zugriff" fuer
 * jede Rolle ausser service_role (rolbypassrls = true). Die Rechtepruefung
 * dieser Route findet deshalb ausschliesslich oben auf Tabellenebene statt,
 * nicht auf Speicherebene -- genau das macht die serverseitige Route
 * (statt eines direkten oder signierten Bucket-Links) zur einzigen Tuer zu
 * den Bytes.
 *
 * Content-Type/-Disposition: mime_type auf notes.note_attachments hat keine
 * Trigger-Immunitaet (der Identitaets-Trigger schuetzt nur note_id/tenant_id/
 * id) und war bislang ohne Wertebereichs-Pruefung per PostgREST direkt
 * aenderbar -- ein auf "text/html" umgebogener Wert waere hier UNGEPRUEFT in
 * den Content-Type-Header uebernommen und "inline" vom eigenen Origin
 * ausgeliefert worden: gespeichertes XSS (Sicherheitsreview, Task 10
 * Fix-Runde 1). resolveNoteAttachmentDelivery klemmt deshalb JEDEN nicht in
 * NOTES_ALLOWED_ATTACHMENT_TYPES enthaltenen Wert auf
 * application/octet-stream und erlaubt "inline" nur fuer die Typen, die der
 * Editor tatsaechlich direkt darstellt (Bilder, PDF) -- Verteidigung in der
 * Tiefe zusaetzlich zur neuen CHECK-Constraint auf der Datenbank (Migration
 * 20260801100700_notes_note_attachments_mime_type_check.sql). Der
 * X-Content-Type-Options-Header schliesst die verbleibende Sniffing-Flaeche
 * fuer Browser, die den geklemmten Content-Type ignorieren wuerden.
 */
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { resolveNoteAttachmentDelivery } from "@/lib/notes/attachment-rules";
import { NOTES_ATTACHMENTS_BUCKET, noteAttachmentObjectPath } from "@/lib/notes/attachment-storage";

/**
 * Gleiche Definition wie isUuid() in ../../../../(main)/dashboard/notes/actions.ts:
 * kein Injektionsrisiko (PostgREST typisiert Parameter), nur ein fruehes,
 * sauberes 404 statt eines rohen Postgres-Cast-Fehlers fuer offensichtlich
 * ungueltige ids.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ attachmentId: string }> },
) {
  const { attachmentId } = await params;
  if (!UUID_RE.test(attachmentId)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { data: row, error } = await supabase
    .schema("notes")
    .from("note_attachments")
    .select("tenant_id, note_id, mime_type, file_name")
    .eq("id", attachmentId)
    .maybeSingle();

  if (error) return new Response("Error", { status: 500 });
  if (!row) return new Response("Not found", { status: 404 });

  const objectPath = noteAttachmentObjectPath(String(row.tenant_id), String(row.note_id), attachmentId);

  const storage = await createServiceRoleClient();
  const { data: blob, error: downloadError } = await storage.storage
    .from(NOTES_ATTACHMENTS_BUCKET)
    .download(objectPath);
  if (downloadError || !blob) return new Response("Not found", { status: 404 });

  const { contentType, disposition } = resolveNoteAttachmentDelivery(String(row.mime_type));
  const fileName = encodeURIComponent(String(row.file_name));

  return new Response(blob.stream(), {
    headers: {
      "Content-Type": contentType,
      // RFC 6266: filename= erlaubt kein Prozent-encoding, filename*=
      // (mit Charset-Praefix) ist die korrekte Form dafuer -- dieselbe
      // Schreibweise wie in src/app/api/mail/attachments/[attachmentId]/route.ts.
      "Content-Disposition": `${disposition}; filename*=UTF-8''${fileName}`,
      "Cache-Control": "private, max-age=0, must-revalidate",
      // Verteidigung in der Tiefe zur mime_type-Klemme oben: verhindert,
      // dass ein Browser den ausgelieferten Inhalt trotz gesetztem
      // Content-Type eigenmaechtig als HTML/Skript interpretiert.
      "X-Content-Type-Options": "nosniff",
    },
  });
}
