/**
 * Eine Datei herunterladen -- durchgereicht, nicht gesammelt.
 *
 * Die Antwort von oCIS wird als Datenstrom weitergegeben (`upstream.body`), nie
 * als Puffer: eine grosse Datei wuerde sonst vollstaendig im Arbeitsspeicher des
 * Servers landen. Weitergereicht wird dabei nur der Koerper; die Kopfzeilen baut
 * diese Route selbst, denn die von oCIS traegt seine Adresse
 * (Sicherheitsauflage 1).
 *
 * Die Kopfzeilen sind dieselben wie bei den Notiz-Anhaengen
 * (`src/app/api/notes/attachments/[attachmentId]/route.ts`) -- und dieselbe
 * Lehre steckt darin: der Inhaltstyp kommt aus einer fremden Quelle und wird
 * nicht ungeprueft uebernommen.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { encodeSegment } from "@/lib/files/ocis-paths";
import { FILES_INLINE_CONTENT_TYPES } from "@/lib/files/preview-kind";
import { downloadFile } from "@/lib/files/ocis-webdav";
import {
  filesErrorResponse,
  readEntryTarget,
  withCheckedTarget,
} from "@/lib/files/route-support.server";

export const dynamic = "force-dynamic";

/**
 * Die Positivliste der Inhaltstypen, die unveraendert weitergereicht werden.
 *
 * Ausgeliefert wird als `attachment`, ausser `inline=1` und der geklemmte
 * Typ steht auf der engen Vorschau-Liste (Bilder, PDF, Text, Markdown). Alles
 * ausserhalb von `ALLOWED_CONTENT_TYPES` wird auf `application/octet-stream`
 * geklemmt: ein aus der Ablage stammendes `text/html` waere sonst der Weg
 * zu gespeichertem XSS, sobald der Browser den Inhalt inline zeigt.
 */
const ALLOWED_CONTENT_TYPES = new Set([
  ...FILES_INLINE_CONTENT_TYPES,
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

const FALLBACK_CONTENT_TYPE = "application/octet-stream";

/** `text/plain; charset=utf-8` ist derselbe Typ wie `text/plain`. */
function safeContentType(raw: string | null): string {
  const type = (raw ?? "").split(";")[0].trim().toLowerCase();
  return ALLOWED_CONTENT_TYPES.has(type) ? type : FALLBACK_CONTENT_TYPE;
}

export async function GET(request: Request) {
  try {
    const access = await requireFilesAccess({ allowShareOnly: true });
    const target = readEntryTarget(request);
    const { driveId, path } = target;
    const upstream = await withCheckedTarget(access, target, (ctx) =>
      downloadFile(ctx.base, ctx.token, driveId, path),
    );

    // Der Name kommt aus dem geprueften Pfad und nicht aus der Antwort von
    // oCIS: deren `Content-Disposition` ist eine fremde Angabe.
    const fileName = path.slice(path.lastIndexOf("/") + 1);
    const contentType = safeContentType(upstream.headers.get("content-type"));
    const wantInline = new URL(request.url).searchParams.get("inline") === "1";
    // Nur der geklemmte Typ entscheidet -- nie die Dateiendung und nie der
    // rohe oCIS-Typ. `text/html` landet oben auf octet-stream und bleibt
    // deshalb auch mit `inline=1` ein Anhang.
    const disposition =
      wantInline && FILES_INLINE_CONTENT_TYPES.has(contentType) ? "inline" : "attachment";

    return new Response(upstream.body, {
      headers: {
        "Content-Type": contentType,
        // RFC 6266 mit der erweiterten Form aus RFC 8187. Kodiert wird mit
        // `encodeSegment` und nicht mit `encodeURIComponent`: letzteres laesst
        // `! ' ( ) *` stehen, und davon gehoeren `' ( ) *` nicht zu attr-char.
        // Ein Name wie „Rechnung (2).pdf" waere sonst keine gueltige ext-value.
        "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeSegment(fileName)}`,
        "Cache-Control": "private, max-age=0, must-revalidate",
        // Verteidigung in der Tiefe zur Klemme oben: kein Browser soll den
        // Inhalt trotz gesetztem Typ eigenmaechtig als HTML deuten.
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
