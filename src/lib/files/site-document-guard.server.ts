import "server-only";

import { createClient } from "@/lib/database/server";
import { hasAnyPermission } from "@/lib/permissions/permission-checks";

/**
 * Büro, Projektleitung und Geschäftsführung sehen kaufmännische Unterlagen.
 * Ein Baustellenkonto ohne Finanzrecht sieht sie nicht.
 */
export async function canSeeCommercialProjectFiles(): Promise<boolean> {
  const supabase = await createClient();
  return hasAnyPermission(supabase, [
    "finance.read",
    "finance.write",
    "finance.manage",
    "projects.manage",
  ]);
}
