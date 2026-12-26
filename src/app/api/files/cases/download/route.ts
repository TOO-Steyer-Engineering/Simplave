/**
 * Datei aus einem Fallordner. Unternehmens-`/download` weist ERP/ ab.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { parseEntityKind } from "@/lib/files/cases-space";
import {
  assertCanReadCase,
  caseAbsolutePath,
  withCaseDrive,
} from "@/lib/files/entity-folders.server";
import { encodeSegment } from "@/lib/files/ocis-paths";
import { FILES_INLINE_CONTENT_TYPES } from "@/lib/files/preview-kind";
import { downloadFile } from "@/lib/files/ocis-webdav";
import { filesErrorResponse } from "@/lib/files/route-support.server";
import { FilesAccessError } from "@/lib/files/space-guard";

export const dynamic = "force-dynamic";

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

function safeContentType(raw: string | null): string {
  const type = (raw ?? "").split(";")[0].trim().toLowerCase();
  return ALLOWED_CONTENT_TYPES.has(type) ? type : FALLBACK_CONTENT_TYPE;
}

export async function GET(request: Request) {
  try {
    const access = await requireFilesAccess();
    await assertCanReadCase(access);
    const params = new URL(request.url).searchParams;
    const kind = parseEntityKind(params.get("entityKind"));
    const entityId = (params.get("entityId") ?? "").trim();
    const relative = (params.get("path") ?? "").trim();
    if (kind === null || entityId === "" || relative === "") throw new FilesAccessError("not_found");

    const { upstream, fileName } = await withCaseDrive(access, kind, entityId, async (ctx) => {
      const path = caseAbsolutePath(ctx.folderPath, relative);
      const response = await downloadFile(ctx.base, ctx.token, ctx.driveId, path);
      return { upstream: response, fileName: path.slice(path.lastIndexOf("/") + 1) };
    });

    const contentType = safeContentType(upstream.headers.get("content-type"));
    const wantInline = params.get("inline") === "1";
    const disposition =
      wantInline && FILES_INLINE_CONTENT_TYPES.has(contentType) ? "inline" : "attachment";

    return new Response(upstream.body, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeSegment(fileName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
