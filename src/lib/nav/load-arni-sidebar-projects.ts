import type { SupabaseClient } from "@supabase/supabase-js";
import type { BuildArniSidebarProjectRef } from "@/lib/nav/build-arni-sidebar-sections";

type ProjectEmbed = {
  id: string;
  code: string | null;
  name: string;
  description?: string | null;
  is_active?: boolean;
};

export type ArniSidebarProjects = {
  openProject: BuildArniSidebarProjectRef | null;
  favoriteProjects: BuildArniSidebarProjectRef[];
};

function unwrapProject(projects: unknown): ProjectEmbed | null {
  const item = Array.isArray(projects) ? projects[0] ?? null : projects;
  if (!item || typeof item !== "object") return null;
  const p = item as ProjectEmbed;
  return p.id ? p : null;
}

/** Sidebar-Label = Projekttitel (`name`), nicht Code+Name. */
export function formatArniSidebarProjectLabel(p: { name: string }): string {
  return p.name;
}

function toSidebarProjectRef(p: ProjectEmbed): BuildArniSidebarProjectRef {
  return {
    id: p.id,
    label: formatArniSidebarProjectLabel(p),
    code: p.code,
    description: p.description ?? null,
  };
}

/** Favoriten ohne das bereits als openProject geführte Projekt. */
export function dedupeArniSidebarFavorites(
  openProject: BuildArniSidebarProjectRef | null,
  favorites: BuildArniSidebarProjectRef[],
): BuildArniSidebarProjectRef[] {
  if (!openProject) return favorites;
  return favorites.filter((f) => f.id !== openProject.id);
}

/**
 * Zuletzt geöffnetes Projekt + Favoriten für Arni Projekte-L2.
 * Fehler/Leer → leere Refs (Sidebar bleibt nutzbar).
 */
export async function loadArniSidebarProjects(
  supabase: SupabaseClient,
  userId: string,
  tenantId: string | null | undefined,
): Promise<ArniSidebarProjects> {
  if (!tenantId) {
    return { openProject: null, favoriteProjects: [] };
  }

  try {
    const recentRes = await supabase
      .from("project_recent_views")
      .select("project_id, projects(id, code, name, description, is_active)")
      .eq("user_id", userId)
      .eq("tenant_id", tenantId)
      .order("last_viewed_at", { ascending: false })
      .limit(1);

    const recentProject = unwrapProject(recentRes.data?.[0]?.projects ?? null);
    const openProject: BuildArniSidebarProjectRef | null = recentProject
      ? toSidebarProjectRef(recentProject)
      : null;

    return { openProject, favoriteProjects: [] };
  } catch {
    return { openProject: null, favoriteProjects: [] };
  }
}
