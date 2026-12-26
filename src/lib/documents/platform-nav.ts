import type { SupabaseClient } from "@supabase/supabase-js";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";

/**
 * Sidetree-Sichtbarkeit globale Dokumentenplattform (Phase 1).
 * Nur bei explizitem Tenant-Flag + Hub-Flag und passender Berechtigung.
 */
export async function getDocumentsPlatformSidebarVisible(
  supabase: SupabaseClient,
  tenantId: string | null
): Promise<boolean> {
  if (!tenantId) return false;
  const { data } = await supabase
    .from("tenant_settings")
    .select("documents_module_enabled, documents_hub_sidebar_enabled")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!data?.documents_module_enabled || !data?.documents_hub_sidebar_enabled) return false;
  return hasAnyPermission(supabase, ["documents.platform.read", "documents.platform.manage"]);
}
