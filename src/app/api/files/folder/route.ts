/**
 * Einen Ordner anlegen.
 *
 * Die erste Route, die etwas veraendert -- und damit die erste, die `files.write`
 * verlangt. Die Pruefung steht vor dem Lesen des Koerpers: eine Person ohne
 * Schreibrecht bekommt dieselbe Antwort, gleich ob ihr Name gueltig gewesen
 * waere oder nicht.
 *
 * Zusammengesetzt wird der Zielpfad mit `joinRelativePath` und nicht mit einer
 * Zeichenkettenverkettung: das ist die Stelle, an der ein Schraegstrich oder ein
 * -- auch kodierter -- Verzeichnisverweis im Namen auffaellt
 * (Sicherheitsauflage 3). Kodiert wird danach genau einmal, in `webdavUrl`.
 *
 * Kein `force-dynamic`: Handler ausserhalb von GET wertet Next.js ohnehin nie
 * statisch aus.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { joinRelativePath } from "@/lib/files/ocis-paths";
import { createFolder } from "@/lib/files/ocis-webdav";
import {
  assertCanWrite,
  filesErrorResponse,
  filesJsonResponse,
  readNamedTarget,
  withCheckedTarget,
} from "@/lib/files/route-support.server";

export async function POST(request: Request) {
  try {
    const access = await requireFilesAccess({ allowShareOnly: true });
    assertCanWrite(access);
    const { driveId, path, name } = await readNamedTarget(request, "name");
    const target = joinRelativePath(path, name);

    await withCheckedTarget(access, { driveId, path: target }, (ctx) =>
      createFolder(ctx.base, ctx.token, driveId, target),
    );

    // Zurueck geht der Pfad, nie eine Adresse (Sicherheitsauflage 1) -- und
    // dekodiert, damit die Oberflaeche ihn unveraendert weiterverwenden kann.
    return filesJsonResponse({ path: target });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
