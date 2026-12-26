/**
 * Sichtbarkeit des Navigationspunktes „Dateien", nach dem Vorbild von
 * `src/lib/documents/platform-nav.ts`.
 *
 * Die Dateiablage ist immer aktiv. Sichtbar ist der Punkt nur noch mit Mandant
 * und `files.read` — dieselbe Schranke wie `/dashboard/files`.
 *
 * Bewusst **kein** `server-only` und der Client als Parameter: die Prüfung ist
 * damit ohne Sitzung prüfbar, und das Layout hat den Client ohnehin schon.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { PERMISSION_KEYS, hasPermission } from "@/lib/permissions/permission-checks";

export async function getFilesSidebarVisible(
  supabase: SupabaseClient,
  tenantId: string | null,
): Promise<boolean> {
  if (!tenantId) return false;
  return hasPermission(supabase, PERMISSION_KEYS.FILES_READ);
}
