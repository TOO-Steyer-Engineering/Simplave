import type { SupabaseClient } from "@supabase/supabase-js";
import { hasAnyPermission, hasPermission } from "@/lib/permissions/permission-checks";
import {
  GLOBAL_SEARCH_LIMIT_PER_KIND,
  groupGlobalSearchRows,
  isGlobalSearchQueryReady,
  kindsForPermissions,
  normalizeGlobalSearchQuery,
  type GlobalSearchEntityKind,
  type GlobalSearchGroup,
  type GlobalSearchHit,
  type GlobalSearchPermissionFlags,
} from "@/lib/search/global-search-kinds";

export async function resolveGlobalSearchPermissions(
  supabase: SupabaseClient,
): Promise<GlobalSearchPermissionFlags> {
  const [projects, finance, crm, inventory, hr, collections, settingsAccess, templates, files, notes] =
    await Promise.all([
      hasAnyPermission(supabase, ["projects.read", "projects.write", "projects.manage"]),
      hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]),
      hasAnyPermission(supabase, ["crm.read", "crm.write", "crm.manage"]),
      hasAnyPermission(supabase, ["inventory.read", "inventory.write", "inventory.manage"]),
      hasAnyPermission(supabase, ["hr.read", "hr.write", "hr.manage"]),
      hasAnyPermission(supabase, ["collections.read", "collections.write", "collections.manage"]),
      hasPermission(supabase, "roles.manage"),
      hasAnyPermission(supabase, [
        "documents.platform.read",
        "documents.platform.manage",
        "templates.manage",
      ]),
      hasAnyPermission(supabase, ["files.read", "files.write", "files.manage"]),
      hasAnyPermission(supabase, ["notes.read", "notes.write", "notes.manage"]),
    ]);

  return {
    projects,
    finance,
    crm,
    tasks: projects,
    inventory,
    hr,
    collections,
    company: true,
    settingsAccess,
    templates,
    workflows: true,
    sequences: finance || hr || projects,
    files,
    notes,
  };
}

function mapRows(
  data: unknown,
): Array<{
  entity_kind: string;
  entity_id: string;
  title: string;
  subtitle: string | null;
  href: string;
}> {
  if (!Array.isArray(data)) return [];
  return data.map((row: Record<string, unknown>) => ({
    entity_kind: String(row.entity_kind ?? ""),
    entity_id: String(row.entity_id ?? ""),
    title: String(row.title ?? ""),
    subtitle: row.subtitle == null ? null : String(row.subtitle),
    href: String(row.href ?? ""),
  }));
}

async function loadProjectInTenant(
  supabase: SupabaseClient,
  projectId: string,
): Promise<boolean> {
  const { data } = await supabase.from("projects").select("id").eq("id", projectId).maybeSingle();
  return data != null && typeof data === "object" && "id" in data;
}

export async function runGlobalSearch(
  supabase: SupabaseClient,
  rawQuery: string,
  kindFilter?: readonly GlobalSearchEntityKind[] | null,
  projectId?: string | null,
): Promise<{ ok: boolean; groups: GlobalSearchGroup[]; error?: string }> {
  const query = normalizeGlobalSearchQuery(rawQuery);
  if (!isGlobalSearchQueryReady(query)) return { ok: true, groups: [] };

  if (projectId) {
    const exists = await loadProjectInTenant(supabase, projectId);
    if (!exists) return { ok: true, groups: [] };
  }

  const perms = await resolveGlobalSearchPermissions(supabase);
  let kinds = kindsForPermissions(perms, { projectScoped: Boolean(projectId) });
  if (kindFilter && kindFilter.length > 0) {
    const allowed = new Set(kinds);
    kinds = kindFilter.filter((k) => allowed.has(k));
  }
  if (kinds.length === 0) return { ok: true, groups: [] };

  const { data, error } = await supabase.rpc("global_search_documents", {
    p_query: query,
    p_kinds: kinds,
    p_limit_per_kind: GLOBAL_SEARCH_LIMIT_PER_KIND,
    p_project_id: projectId ?? null,
  });
  if (error) return { ok: false, groups: [], error: error.message };
  const rows = mapRows(data);
  return {
    ok: true,
    groups: groupGlobalSearchRows(rows, kinds),
  };
}

export async function listGlobalSearchSuggestions(
  supabase: SupabaseClient,
  kindFilter?: readonly GlobalSearchEntityKind[] | null,
  projectId?: string | null,
): Promise<{
  ok: boolean;
  groups: GlobalSearchGroup[];
  allowedKinds: GlobalSearchEntityKind[];
  error?: string;
}> {
  const perms = await resolveGlobalSearchPermissions(supabase);
  if (projectId) {
    const exists = await loadProjectInTenant(supabase, projectId);
    if (!exists) {
      return { ok: true, groups: [], allowedKinds: kindsForPermissions(perms, { projectScoped: true }) };
    }
  }

  const allowedKinds = kindsForPermissions(perms, { projectScoped: Boolean(projectId) });
  let kinds = allowedKinds;
  if (kindFilter && kindFilter.length > 0) {
    const allowed = new Set(kinds);
    kinds = kindFilter.filter((k) => allowed.has(k));
  }
  if (kinds.length === 0) return { ok: true, groups: [], allowedKinds };

  const { data, error } = await supabase.rpc("global_search_suggestions", {
    p_kinds: kinds,
    p_limit: GLOBAL_SEARCH_LIMIT_PER_KIND,
    p_project_id: projectId ?? null,
  });
  if (error) return { ok: false, groups: [], allowedKinds, error: error.message };
  return {
    ok: true,
    groups: groupGlobalSearchRows(mapRows(data), kinds),
    allowedKinds,
  };
}

export type { GlobalSearchHit };
