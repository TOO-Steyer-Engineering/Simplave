/**
 * Umbenennen und Loeschen im Fallordner.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { parseEntityKind } from "@/lib/files/cases-space";
import {
  assertCanWriteCase,
  caseAbsolutePath,
  withCaseDrive,
} from "@/lib/files/entity-folders.server";
import {
  destinationPathForMove,
  destinationPathForRename,
  parseEntryPatchMode,
} from "@/lib/files/entry-patch";
import { FilesPathError } from "@/lib/files/ocis-paths";
import { deleteEntry, moveEntry } from "@/lib/files/ocis-webdav";
import { filesErrorResponse, filesJsonResponse } from "@/lib/files/route-support.server";
import { FilesAccessError } from "@/lib/files/space-guard";

function readKindId(source: { entityKind?: unknown; entityId?: unknown }): {
  kind: ReturnType<typeof parseEntityKind>;
  entityId: string;
} {
  return {
    kind: parseEntityKind(typeof source.entityKind === "string" ? source.entityKind : null),
    entityId: typeof source.entityId === "string" ? source.entityId.trim() : "",
  };
}

export async function PATCH(request: Request) {
  try {
    const access = await requireFilesAccess();
    await assertCanWriteCase(access);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const { kind, entityId } = readKindId(body);
    const relative = typeof body.path === "string" ? body.path : "";
    if (kind === null || entityId === "" || relative === "") {
      throw new FilesAccessError("not_found");
    }

    const path = await withCaseDrive(access, kind, entityId, async (ctx) => {
      const from = caseAbsolutePath(ctx.folderPath, relative);
      if (from === ctx.folderPath) throw new FilesPathError("invalid_path");
      const mode = parseEntryPatchMode(body);
      const destRelative =
        mode.kind === "rename"
          ? destinationPathForRename(relative, mode.name)
          : destinationPathForMove(relative, mode.targetFolder);
      const to = caseAbsolutePath(ctx.folderPath, destRelative);
      await moveEntry(ctx.base, ctx.token, ctx.driveId, from, to);
      return destRelative;
    });
    return filesJsonResponse({ path });
  } catch (error) {
    return filesErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const access = await requireFilesAccess();
    await assertCanWriteCase(access);
    const params = new URL(request.url).searchParams;
    const kind = parseEntityKind(params.get("entityKind"));
    const entityId = (params.get("entityId") ?? "").trim();
    const relative = (params.get("path") ?? "").trim();
    if (kind === null || entityId === "" || relative === "") throw new FilesAccessError("not_found");

    await withCaseDrive(access, kind, entityId, async (ctx) => {
      const path = caseAbsolutePath(ctx.folderPath, relative);
      if (path === ctx.folderPath) throw new FilesPathError("invalid_path");
      await deleteEntry(ctx.base, ctx.token, ctx.driveId, path);
    });
    return filesJsonResponse({ path: relative });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
