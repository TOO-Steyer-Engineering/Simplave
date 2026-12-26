"use server";

import { revalidatePath } from "next/cache";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { loadSidebarFavoriteHrefs } from "@/lib/nav/load-sidebar-favorites";
import {
  parseFavoriteHrefs,
  sanitizeFavoriteHrefs,
} from "@/lib/nav/sidebar-favorites";

export type SaveSidebarFavoritesResult = { ok: true; hrefs: string[] } | { ok: false; error: string };

export async function saveSidebarFavorites(
  nextHrefs: unknown,
  visibleHrefs: unknown,
): Promise<SaveSidebarFavoritesResult> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, user, tenantId } = ctx;
  if (!tenantId) return { ok: false, error: "no-tenant" };

  const storedHrefs = await loadSidebarFavoriteHrefs(supabase, user.id, tenantId);
  const hrefs = sanitizeFavoriteHrefs({
    nextHrefs,
    visibleHrefs: parseFavoriteHrefs(visibleHrefs),
    storedHrefs,
  });

  const { error } = await supabase.from("sidebar_nav_favorites").upsert(
    {
      tenant_id: tenantId,
      user_id: user.id,
      hrefs,
    },
    { onConflict: "tenant_id,user_id" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath("/", "layout");
  return { ok: true, hrefs };
}
