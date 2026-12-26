"use server";

import { createClient } from "@/lib/database/server";
import {
  listGlobalSearchSuggestions,
  runGlobalSearch,
} from "@/lib/search/global-search.server";
import type {
  GlobalSearchEntityKind,
  GlobalSearchGroup,
} from "@/lib/search/global-search-kinds";

export async function searchGlobalAction(
  query: string,
  kinds?: GlobalSearchEntityKind[],
  projectId?: string | null,
): Promise<{ ok: true; groups: GlobalSearchGroup[] } | { ok: false; groups: GlobalSearchGroup[] }> {
  try {
    const supabase = await createClient();
    const result = await runGlobalSearch(supabase, query, kinds, projectId);
    if (!result.ok) return { ok: false, groups: [] };
    return { ok: true, groups: result.groups };
  } catch {
    return { ok: false, groups: [] };
  }
}

export async function suggestGlobalSearchAction(
  kinds?: GlobalSearchEntityKind[],
  projectId?: string | null,
): Promise<{ ok: true; groups: GlobalSearchGroup[] } | { ok: false; groups: GlobalSearchGroup[] }> {
  try {
    const supabase = await createClient();
    const result = await listGlobalSearchSuggestions(supabase, kinds, projectId);
    if (!result.ok) return { ok: false, groups: [] };
    return { ok: true, groups: result.groups };
  } catch {
    return { ok: false, groups: [] };
  }
}
