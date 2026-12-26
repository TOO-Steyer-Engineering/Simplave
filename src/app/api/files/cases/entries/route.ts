/**
 * Inhalt eines Fallordners.
 *
 * Erst Fachrecht, dann Mapping (legt den Ordner bei Bedarf leer an), dann
 * PROPFIND auf den gemappten Pfad. Fehlendes Recht und fehlender Fall sind
 * dieselbe Antwort.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { parseEntityKind } from "@/lib/files/cases-space";
import { listCaseEntries } from "@/lib/files/entity-folders.server";
import { normalizeRelativePath } from "@/lib/files/ocis-paths";
import { filesErrorResponse, filesJsonResponse } from "@/lib/files/route-support.server";
import { FilesAccessError } from "@/lib/files/space-guard";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const access = await requireFilesAccess();
    const params = new URL(request.url).searchParams;
    const kind = parseEntityKind(params.get("entityKind"));
    const entityId = (params.get("entityId") ?? "").trim();
    if (kind === null || entityId === "") throw new FilesAccessError("not_found");
    const path = normalizeRelativePath(params.get("path") ?? "");
    const result = await listCaseEntries(access, kind, entityId, path);
    return filesJsonResponse(result);
  } catch (error) {
    return filesErrorResponse(error);
  }
}
