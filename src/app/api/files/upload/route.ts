/**
 * Eine Upload-Sitzung eroeffnen.
 *
 * Der Browser bekommt hier eine eigene Kennung und sonst nichts. Die
 * `Location`, die oCIS beim Anlegen liefert, ist ein Zeiger auf den internen
 * Dienst und bleibt im Arbeitsspeicher des Servers (Sicherheitsauflagen 1
 * und 6) -- `ocis-tus` prueft sie streng, bevor sie ueberhaupt gespeichert
 * wird, und diese Route reicht sie nirgendwohin weiter.
 *
 * Die Groesse ist Pflicht und muss exakt stimmen: oCIS unterstuetzt
 * `creation-defer-length` nicht. Geprueft wird sie nicht hier, sondern in
 * `createUpload` -- eine zweite Bytezahl-Pruefung an dieser Stelle waere eine
 * zweite Wahrheit ueber dieselbe Frage, und die beiden liefen auseinander.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { joinRelativePath } from "@/lib/files/ocis-paths";
import {
  createUpload,
  defaultSessionExpiry,
  newUploadSessionId,
  rememberUpload,
} from "@/lib/files/ocis-tus";
import {
  assertCanWrite,
  filesErrorResponse,
  filesJsonResponse,
  readNamedTarget,
  withCheckedTarget,
} from "@/lib/files/route-support.server";

export const dynamic = "force-dynamic";

/**
 * Die angekuendigte Groesse, wie sie in der Anfrage steht.
 *
 * Geprueft wird hier nur der Typ. Was eine Bytezahl ist, entscheidet
 * `createUpload` -- eine fehlende Angabe kommt deshalb als `NaN` dort an und
 * faellt durch dieselbe Pruefung wie eine unsinnige. Zwei Bytezahl-Pruefungen
 * waeren zwei Wahrheiten ueber dieselbe Frage.
 */
const sizeBytesOf = (body: Record<string, unknown>) =>
  typeof body.sizeBytes === "number" ? body.sizeBytes : Number.NaN;

export async function POST(request: Request) {
  try {
    const access = await requireFilesAccess({ allowShareOnly: true });
    // Hochladen ist Schreiben. `files.read` reicht dafuer nicht -- sonst duerfte
    // jede Person, die sehen darf, auch ablegen. Vor dem Lesen des Koerpers:
    // sonst waere die Fehlermeldung einer Person ohne Schreibrecht ein Hinweis
    // darauf, was mit dem Recht moeglich gewesen waere.
    assertCanWrite(access);

    const { driveId, path: folderPath, name, body } = await readNamedTarget(request, "name");
    // Der Zielpfad entsteht aus beiden Angaben und wird dabei geprueft:
    // `joinRelativePath` weist einen Namen mit Trenner oder Verzeichnisverweis
    // ab, auch in kodierter Form (Sicherheitsauflage 3). Das geschieht vor der
    // Space-Pruefung, damit eine schon an der Form gescheiterte Anfrage oCIS
    // gar nicht erst erreicht.
    const path = joinRelativePath(folderPath, name);
    const sizeBytes = sizeBytesOf(body);

    const { uploadUrl } = await withCheckedTarget(access, { driveId, path }, (ctx) =>
      createUpload(ctx.base, ctx.token, driveId, path, sizeBytes),
    );

    const sessionId = newUploadSessionId();
    rememberUpload({
      id: sessionId,
      uploadUrl,
      driveId,
      path,
      sizeBytes,
      offset: 0,
      // Die Sitzung gehoert dieser Person. Die Kennung kommt aus dem
      // Zugriffskontext und nie aus der Anfrage -- sonst waere jede geratene
      // Sitzungskennung ein Zugriff auf einen fremden Upload.
      profileId: access.profileId,
      expiresAt: defaultSessionExpiry(),
    });

    return filesJsonResponse({ sessionId, offset: 0 });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
