import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Template-Rollen mit `roles.manage` (templates_plus). PostgREST kann den Schema-Zugriff
 * verweigern (42501) — dann leere Menge, damit Seiten-Laden und Aktionen nicht abbrechen.
 * Direkte `role_permissions` bleiben die primäre Quelle für `grantsRolesManage`.
 */
export async function loadTemplateRolesManageRoleNames(
  service: SupabaseClient,
  tenantId: string,
): Promise<Set<string>> {
  const { data, error } = await service
    .schema("templates_plus")
    .from("role_permission_assignments")
    .select("role_name")
    .eq("tenant_id", tenantId)
    .eq("permission_key", "roles.manage")
    .eq("is_active", true);

  if (error) {
    console.warn("Template roles.manage grants unavailable:", error.message);
    return new Set();
  }

  return new Set((data ?? []).map((row) => row.role_name as string));
}
