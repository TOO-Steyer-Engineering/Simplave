/**
 * Einen vorhandenen Eintrag umbenennen oder verschieben (PATCH) oder loeschen
 * (DELETE).
 *
 * Beides verlangt `files.write`, und beides meint einen **Eintrag**: die Wurzel
 * eines Space ist keiner. Sie umzubenennen oder zu raeumen sind zwei Wege, den
 * Space selbst anzufassen (Sicherheitsauflage 5) -- deshalb faellt der leere
 * Pfad hier, bevor ein Aufruf rausgeht.
 *
 * PATCH akzeptiert `{ driveId, path, newName }` **oder** `{ driveId, path,
 * targetFolder }`, nie beides. Umbenennen haengt den neuen Namen an den
 * Elternordner der Quelle; Verschieben behaelt den Namen und setzt ihn unter
 * `targetFolder` ab (leerer Ordner = Wurzel). Beides laeuft als `MOVE` innerhalb
 * desselben Space; ein Schraegstrich in `newName` wird von `joinRelativePath`
 * abgewiesen statt zu einem Pfad zu werden.
 *
 * Kein `force-dynamic`: Handler ausserhalb von GET wertet Next.js ohnehin nie
 * statisch aus.
 */
import { readTenantSpace, requireFilesAccess, type FilesAccess } from "@/lib/files/access.server";
import {
  destinationPathForMove,
  destinationPathForRename,
  parseEntryPatchMode,
} from "@/lib/files/entry-patch";
import { FilesPathError, parentPathOf } from "@/lib/files/ocis-paths";
import { createClient } from "@/lib/database/server";
import { listFolder, deleteEntry, moveEntry } from "@/lib/files/ocis-webdav";
import { syncProjectFileSearchIndex, syncSpacePathAfterWrite } from "@/lib/search/index-project-file.server";
import {
  assertCanWrite,
  filesErrorResponse,
  filesJsonResponse,
  readBodyTarget,
  readTarget,
  withCheckedTarget,
  type FilesTarget,
} from "@/lib/files/route-support.server";
import { FilesAccessError } from "@/lib/files/space-guard";

export async function PATCH(request: Request) {
  try {
    const access = await requireFilesAccess({ allowShareOnly: true });
    assertCanWrite(access);
    const { driveId, path, body } = await readBodyTarget(request);
    // `readBodyTarget` laesst den leeren Pfad zu -- fuer das Anlegen eines
    // Ordners in der Wurzel ist er gueltig. Hier meint er die Wurzel selbst.
    if (path === "") throw new FilesPathError("invalid_path");
    const mode = parseEntryPatchMode(body);
    const target =
      mode.kind === "rename"
        ? destinationPathForRename(path, mode.name)
        : destinationPathForMove(path, mode.targetFolder);

    const isMove = mode.kind === "move";
    let knownItemId: string | null = null;
    await withCheckedTarget(access, { driveId, path }, () =>
      withCheckedTarget(access, { driveId, path: target }, async (ctx) => {
        if (isMove) {
          try {
            const listed = await listFolder(ctx.base, ctx.token, driveId, parentPathOf(path));
            knownItemId = listed.find((entry) => entry.path === path)?.itemId ?? null;
          } catch {
            knownItemId = null;
          }
        }
        await moveEntry(ctx.base, ctx.token, driveId, path, target);
      }),
    );

    try {
      const company = await readTenantSpace(access.tenantId);
      if (driveId === company) {
        const supabase = await createClient();
        if (isMove && knownItemId) {
          await syncProjectFileSearchIndex({
            supabase,
            tenantId: access.tenantId,
            spacePath: path,
            itemId: knownItemId,
            isFolder: false,
            op: "delete",
          });
        }
        await withCheckedTarget(access, { driveId, path: target }, (ctx) =>
          syncSpacePathAfterWrite({
            supabase,
            tenantId: access.tenantId,
            base: ctx.base,
            token: ctx.token,
            driveId,
            path: target,
            op: "upsert",
          }),
        );
      }
    } catch {
      /* Index darf Move/Rename nicht kippen. */
    }

    return filesJsonResponse({ path: target });
  } catch (error) {
    return filesErrorResponse(error);
  }
}

/**
 * Weist die Wurzel eines Space ab -- den Unternehmens-Space mit eigenem Code.
 *
 * Gelesen wird beim Loeschen mit `readTarget` und nicht mit `readEntryTarget`,
 * obwohl der leere Pfad in beiden Faellen scheitert: `readEntryTarget` waere
 * schon mit `invalid_path` gefallen, und der Unternehmens-Ablage gebuehrt die
 * genauere Auskunft. Sie ist der Bereich, den eine Person nicht loeschen kann,
 * auch nicht versehentlich beim Raeumen ihrer Wurzel.
 *
 * Die Zuordnung kommt aus der Datenbank und nicht aus `ensureTenantSpace`:
 * letzteres legte den Space bei Bedarf an -- ein Seiteneffekt auf einem Weg, der
 * in einer Abweisung endet.
 */
async function assertDeletableEntry(access: FilesAccess, target: FilesTarget): Promise<void> {
  if (target.path !== "") return;
  if (target.driveId === (await readTenantSpace(access.tenantId))) {
    throw new FilesAccessError("company_space_undeletable");
  }
  throw new FilesPathError("invalid_path");
}

export async function DELETE(request: Request) {
  try {
    const access = await requireFilesAccess({ allowShareOnly: true });
    assertCanWrite(access);
    const target = readTarget(request);
    await assertDeletableEntry(access, target);

    const { driveId, path } = target;
    let knownItemId: string | null = null;
    await withCheckedTarget(access, target, async (ctx) => {
      try {
        const listed = await listFolder(ctx.base, ctx.token, driveId, parentPathOf(path));
        knownItemId = listed.find((entry) => entry.path === path)?.itemId ?? null;
      } catch {
        knownItemId = null;
      }
      await deleteEntry(ctx.base, ctx.token, driveId, path);
    });

    try {
      const company = await readTenantSpace(access.tenantId);
      if (driveId === company && knownItemId) {
        const supabase = await createClient();
        await syncProjectFileSearchIndex({
          supabase,
          tenantId: access.tenantId,
          spacePath: path,
          itemId: knownItemId,
          isFolder: false,
          op: "delete",
        });
      }
    } catch {
      /* Index darf Delete nicht kippen. */
    }

    return filesJsonResponse({ path });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
