import type { ProjectBrowseRow } from "./load-project-browse-data";

export const PROJECTS_WORKSPACE_DASHBOARD_ID = "__dashboard__";

/** Phone-Detailkopf: Projektname, bzw. Übersichtstitel auf dem Dashboard. */
export function projectsWorkspaceMobileDetailTitle(options: {
  selectedId: string;
  dashboardId: string;
  projectName: string | null | undefined;
  overviewLabel: string;
}): string {
  if (options.selectedId === options.dashboardId) return options.overviewLabel;
  return options.projectName?.trim() ?? "";
}

export type ProjectsWorkspaceListGroups = {
  favorites: ProjectBrowseRow[];
  rest: ProjectBrowseRow[];
};

/** Favoriten in `favoriteIds`-Reihenfolge oben, übrige Projekte in der gegebenen Reihenfolge. */
export function groupProjectsWorkspaceList(
  projects: ProjectBrowseRow[],
  favoriteIds: readonly string[],
): ProjectsWorkspaceListGroups {
  const byId = new Map(projects.map((project) => [project.id, project]));
  const seen = new Set<string>();
  const favorites: ProjectBrowseRow[] = [];

  for (const id of favoriteIds) {
    const row = byId.get(id);
    if (!row || seen.has(id)) continue;
    favorites.push(row);
    seen.add(id);
  }

  return {
    favorites,
    rest: projects.filter((project) => !seen.has(project.id)),
  };
}
