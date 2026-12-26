import "server-only";

import { requireFilesAccess } from "./access.server";
import { filesCaseHref, type FilesEntityKind } from "./cases-space";
import { hasFinanceRead } from "./entity-folders.server";

/**
 * Link auf der Vorgangs-Karte -- oder keiner, wenn die Dateiablage aus ist
 * oder `files.read` fehlt.
 */
export async function loadFilesCaseOpenHref(
  kind: FilesEntityKind,
  entityId: string,
): Promise<string | null> {
  try {
    const access = await requireFilesAccess();
    if (!(await hasFinanceRead(access))) return null;
    return filesCaseHref(kind, entityId);
  } catch {
    return null;
  }
}
