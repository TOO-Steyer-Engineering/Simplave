/**
 * Einen Abschnitt annehmen (`PATCH`) und den Fortschritt melden (`GET`).
 *
 * Drei Dinge tragen diese Route:
 *
 * 1. **Die Sitzung gehoert einer Person.** `getUpload` bekommt die
 *    Profil-Kennung aus dem Zugriffskontext, nie aus der Anfrage. Fremde und
 *    unbekannte Kennung ergeben dieselbe Antwort -- sonst waere die
 *    Sitzungskennung ein Existenz-Orakel. Weil ein Profil zu genau einem
 *    Mandanten gehoert, ist damit auch die Mandantengrenze gezogen.
 * 2. **Der Versatz wird abgeglichen, nicht uebernommen.** Ein stillschweigend
 *    falscher Versatz erzeugt eine beschaedigte Datei, ohne dass irgendwo ein
 *    Fehler auftaucht. Weicht er ab, geht kein einziges Byte raus.
 * 3. **Die Space-Kennung kommt hier aus der Sitzung, nicht aus dem Browser.**
 *    Geprueft wurde sie beim Eroeffnen (`withCheckedDrive`); es gibt an dieser
 *    Route keine Kennung, die ungeprueft uebernommen werden koennte
 *    (Sicherheitsauflage 2). Die Space-Liste je Abschnitt erneut zu holen waere
 *    zwei Graph-Aufrufe pro 10 MB, ohne dass eine weitere Eingabe dazukaeme.
 *
 * Die Sitzungen liegen im Arbeitsspeicher: ein Neustart des Servers verwirft
 * sie. Fuer die Oberflaeche ist dieser Fall `404` -- "diese Sitzung gibt es
 * nicht (mehr), beginne die Datei neu" -- und damit etwas anderes als der `409`
 * eines falschen Versatzes, nach dem sie sich einfach neu ausrichtet.
 */
import { requireFilesAccess, withUserToken, readTenantSpace } from "@/lib/files/access.server";
import { createClient } from "@/lib/database/server";
import { syncSpacePathAfterWrite } from "@/lib/search/index-project-file.server";
import {
  forgetUpload,
  getUpload,
  sendChunk,
  updateUploadOffset,
} from "@/lib/files/ocis-tus";
import {
  assertCanWrite,
  filesErrorResponse,
  filesJsonResponse,
} from "@/lib/files/route-support.server";
import { FilesAccessError } from "@/lib/files/space-guard";

export const dynamic = "force-dynamic";

type SessionContext = { params: Promise<{ sessionId: string }> };

/** Wie in `ocis-tus`: `Number` allein nimmt auch `"0x10"`, `"+8"` und `"1e1"`. */
const DIGITS_ONLY = /^\d+$/u;

/**
 * Der Versatz, den der Browser fuer sich behauptet -- oder `null`, wenn er
 * keinen brauchbaren genannt hat.
 *
 * `null` fuehrt unten in denselben Zweig wie ein abweichender Wert: die Antwort
 * nennt den Versatz, den der Server haelt, und der Browser richtet sich daran
 * aus. Eine eigene Fehlerantwort fuer "Kopfzeile fehlt" braeuchte einen Code,
 * der die Oberflaeche zu nichts anderem veranlassen wuerde.
 */
function claimedOffset(request: Request): number | null {
  const raw = request.headers.get("upload-offset");
  if (raw === null || !DIGITS_ONLY.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

/**
 * Die einzige Fehlerantwort dieses Moduls, die `filesErrorResponse` nicht baut:
 * sie traegt neben dem Code eine Angabe, die der Browser braucht, um
 * weiterzumachen. Code und Status sind dieselben wie dort fuer `conflict`.
 */
function offsetConflict(expected: number): Response {
  return Response.json(
    { error: "conflict", offset: expected },
    { status: 409, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request, { params }: SessionContext) {
  try {
    const access = await requireFilesAccess({ allowShareOnly: true });
    // Vor dem Lesen der Sitzung und des Abschnitts: eine Person ohne
    // Schreibrecht soll nicht daran scheitern, dass es die Sitzung nicht gibt.
    assertCanWrite(access);

    const { sessionId } = await params;
    const session = getUpload(sessionId, access.profileId);
    if (session === null) throw new FilesAccessError("not_found");

    if (claimedOffset(request) !== session.offset) return offsetConflict(session.offset);

    const chunk = new Uint8Array(await request.arrayBuffer());
    // Ein Abschnitt, der ueber die angekuendigte Gesamtlaenge hinausreicht, ist
    // ein Protokollverstoss und wird nicht erst von oCIS abgelehnt: gesendet
    // waeren die Bytes dann schon. Der Verstoss liegt beim Aufrufer -- deshalb
    // 413 (`chunk_too_large`) und nicht 502.
    if (session.offset + chunk.byteLength > session.sizeBytes) {
      throw new FilesAccessError("chunk_too_large");
    }

    const { offset } = await withUserToken(access, (ctx) =>
      sendChunk(session.uploadUrl, ctx.token, session.offset, chunk),
    );

    // Zwischen dem Lesen der Sitzung und hier kann sie verfallen sein. Dann ist
    // der Fortschritt verloren, und das zu verschweigen hiesse, einem Upload
    // ohne Sitzung Erfolg zu melden.
    if (!updateUploadOffset(sessionId, access.profileId, offset)) {
      throw new FilesAccessError("not_found");
    }
    if (offset >= session.sizeBytes) {
      const finishedPath = session.path;
      const finishedDrive = session.driveId;
      forgetUpload(sessionId, access.profileId);
      try {
        const company = await readTenantSpace(access.tenantId);
        if (finishedDrive === company) {
          const supabase = await createClient();
          await withUserToken(access, (ctx) =>
            syncSpacePathAfterWrite({
              supabase,
              tenantId: access.tenantId,
              base: ctx.base,
              token: ctx.token,
              driveId: finishedDrive,
              path: finishedPath,
              op: "upsert",
            }),
          );
        }
      } catch {
        /* Index darf Upload nicht kippen. */
      }
    }

    return filesJsonResponse({ offset });
  } catch (error) {
    return filesErrorResponse(error);
  }
}

export async function GET(_request: Request, { params }: SessionContext) {
  try {
    const access = await requireFilesAccess({ allowShareOnly: true });
    // Der Fortschritt gehoert zu einem Schreibvorgang: wem das Schreibrecht
    // entzogen wurde, dem nuetzt die Antwort nichts mehr.
    assertCanWrite(access);

    const { sessionId } = await params;
    const session = getUpload(sessionId, access.profileId);
    if (session === null) throw new FilesAccessError("not_found");

    return filesJsonResponse({ offset: session.offset, sizeBytes: session.sizeBytes });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
