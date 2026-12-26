/**
 * Die Fallliste der Dateiablage: ERP-Vorgaenge mit vorhandenem Mapping.
 *
 * Quelle ist das ERP, nicht oCIS. Ohne Fachrecht ist die Liste leer -- nicht
 * 403, damit `files.read` allein kein Orakel fuer fremde Belege wird.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { listVisibleCases } from "@/lib/files/entity-folders.server";
import { filesErrorResponse, filesJsonResponse } from "@/lib/files/route-support.server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const access = await requireFilesAccess();
    const cases = await listVisibleCases(access);
    return filesJsonResponse({ cases });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
