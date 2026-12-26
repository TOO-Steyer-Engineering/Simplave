import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeListCollapsed } from "./projects-workspace-prefs";

export async function loadProjectsWorkspaceListCollapsed(
  supabase: SupabaseClient,
  userId: string,
  tenantId: string | null | undefined,
): Promise<boolean> {
  if (!tenantId) return false;
  const { data, error } = await supabase
    .from("projects_workspace_user_prefs")
    .select("list_collapsed")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return false;
  return normalizeListCollapsed((data as { list_collapsed?: unknown }).list_collapsed);
}
