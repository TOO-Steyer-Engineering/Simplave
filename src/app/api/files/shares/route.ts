/**
 * Ausgehende Freigaben der angemeldeten Person -- die Zusammenfassung
 * „wer sieht was von mir".
 *
 * Lesen braucht `files.read` (wie die Ablage selbst). Entziehen bleibt auf
 * `POST/DELETE /api/files/share` mit `files.share`.
 */
import { requireFilesAccess } from "@/lib/files/access.server";
import { listOutgoingShares } from "@/lib/files/outgoing-shares.server";
import { filesErrorResponse, filesJsonResponse } from "@/lib/files/route-support.server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const access = await requireFilesAccess();
    const shares = await listOutgoingShares(access);
    return filesJsonResponse({ shares });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
