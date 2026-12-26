import type { SupabaseClient } from "@supabase/supabase-js";
import { parseFavoriteHrefs } from "@/lib/nav/sidebar-favorites";

export async function loadSidebarFavoriteHrefs(
  supabase: SupabaseClient,
  userId: string,
  tenantId: string | null | undefined,
): Promise<string[]> {
  if (!tenantId) return [];
  const { data, error } = await supabase
    .from("sidebar_nav_favorites")
    .select("hrefs")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return [];
  return parseFavoriteHrefs((data as { hrefs?: unknown }).hrefs);
}
