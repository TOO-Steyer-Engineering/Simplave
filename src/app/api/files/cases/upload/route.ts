/**
 * TUS-Sitzung in einem Fallordner. Die oeffentliche Upload-Route nimmt ERP/
 * nicht an; der Browser spricht nur diese Adresse.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { parseEntityKind } from "@/lib/files/cases-space";
import {
  assertCanWriteCase,
  caseAbsolutePath,
  withCaseDrive,
} from "@/lib/files/entity-folders.server";
import { joinRelativePath } from "@/lib/files/ocis-paths";
import {
  createUpload,
  defaultSessionExpiry,
  newUploadSessionId,
  rememberUpload,
} from "@/lib/files/ocis-tus";
import { filesErrorResponse, filesJsonResponse } from "@/lib/files/route-support.server";
import { FilesAccessError } from "@/lib/files/space-guard";

export const dynamic = "force-dynamic";

const sizeBytesOf = (body: Record<string, unknown>) =>
  typeof body.sizeBytes === "number" ? body.sizeBytes : Number.NaN;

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
      return joinRelativePath(parent, name);
    });

    const { uploadUrl, driveId } = await withCaseDrive(access, kind, entityId, async (ctx) => {
      const created = await createUpload(
        ctx.base,
        ctx.token,
        ctx.driveId,
        path,
        sizeBytesOf(body),
      );
      return { uploadUrl: created.uploadUrl, driveId: ctx.driveId };
    });

    const sessionId = newUploadSessionId();
    rememberUpload({
      id: sessionId,
      uploadUrl,
      driveId,
      path,
      sizeBytes: sizeBytesOf(body),
      offset: 0,
      profileId: access.profileId,
      expiresAt: defaultSessionExpiry(),
    });
    return filesJsonResponse({ sessionId, offset: 0 });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
