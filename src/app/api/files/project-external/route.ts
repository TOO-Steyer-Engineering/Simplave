/**
 * „Für Externe ausblenden / freigeben": verschiebt einen Eintrag zwischen dem
 * freigegebenen Projektordner `Projekte/{Projekt}` und dem internen Bereich
 * `Projekte/{Projekt}-Intern` im Unternehmens-Space. Fehlende Elternordner im Ziel
 * werden angelegt. Nur für das Team (Kontext ohne Freigabe-Modus) und nur im
 * Unternehmens-Space.
 */
import { readTenantSpace, requireFilesAccess } from "@/lib/files/access.server";
import { OcisRequestError } from "@/lib/files/ocis-graph";
import { FilesPathError, parentPathOf } from "@/lib/files/ocis-paths";
import { createFolder, moveEntry } from "@/lib/files/ocis-webdav";
import { projectExternalTogglePath } from "@/lib/files/project-external-visibility";
import {
  assertCanWrite,
  filesErrorResponse,
  filesJsonResponse,
  readBodyTarget,
  withCheckedTarget,
} from "@/lib/files/route-support.server";
import { FilesAccessError } from "@/lib/files/space-guard";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const access = await requireFilesAccess();
    assertCanWrite(access);
    const { driveId, path } = await readBodyTarget(request);
    if (path === "") throw new FilesPathError("invalid_path");
    const company = await readTenantSpace(access.tenantId);
    if (company === null || company !== driveId) throw new FilesAccessError("not_found");
    const target = projectExternalTogglePath(path);
    if (target === null) throw new FilesPathError("invalid_path");

    await withCheckedTarget(access, { driveId, path }, () =>
      withCheckedTarget(access, { driveId, path: target }, async (ctx) => {
        const segments = parentPathOf(target).split("/").filter((part) => part !== "");
        let current = "";
        for (const segment of segments) {
          current = current === "" ? segment : `${current}/${segment}`;
          try {
            await createFolder(ctx.base, ctx.token, driveId, current);
          } catch (error) {
            if (!(error instanceof OcisRequestError && error.code === "conflict")) throw error;
          }
        }
        await moveEntry(ctx.base, ctx.token, driveId, path, target);
      }),
    );
    return filesJsonResponse({ path: target });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
