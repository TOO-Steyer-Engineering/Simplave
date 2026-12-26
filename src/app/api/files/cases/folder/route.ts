/**
 * Ordner im offenen Fall anlegen -- nicht ueber `/api/files/folder` mit ERP/.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { parseEntityKind } from "@/lib/files/cases-space";
import {
  assertCanWriteCase,
  caseAbsolutePath,
  withCaseDrive,
} from "@/lib/files/entity-folders.server";
import { joinRelativePath } from "@/lib/files/ocis-paths";
import { createFolder } from "@/lib/files/ocis-webdav";
import { filesErrorResponse, filesJsonResponse } from "@/lib/files/route-support.server";
import { FilesAccessError } from "@/lib/files/space-guard";

export async function POST(request: Request) {
  try {
    const access = await requireFilesAccess();
    await assertCanWriteCase(access);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const kind = parseEntityKind(typeof body.entityKind === "string" ? body.entityKind : null);
    const entityId = typeof body.entityId === "string" ? body.entityId.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const relative = typeof body.path === "string" ? body.path : "";
    if (kind === null || entityId === "" || name === "") throw new FilesAccessError("not_found");

    const path = await withCaseDrive(access, kind, entityId, async (ctx) => {
      const parent = caseAbsolutePath(ctx.folderPath, relative);
      const target = joinRelativePath(parent, name);
      await createFolder(ctx.base, ctx.token, ctx.driveId, target);
      return joinRelativePath(relative, name);
    });
    return filesJsonResponse({ path });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
