/** Spalten der Projekt-Browse-Tabelle, die per Toolbar ein-/ausblendbar sind (Name + Aktionen immer sichtbar). */
export const PROJECT_BROWSE_TOGGLEABLE_COLUMNS = [
  "id",
  "planStart",
  "actualStart",
  "planEnd",
  "actualEnd",
  "timeline",
  "status",
] as const;

export type ProjectBrowseToggleableColumnId = (typeof PROJECT_BROWSE_TOGGLEABLE_COLUMNS)[number];

export type ProjectBrowseColumnVisibility = Record<ProjectBrowseToggleableColumnId, boolean>;

export const PROJECT_BROWSE_DEFAULT_COLUMN_VISIBILITY: ProjectBrowseColumnVisibility = {
  id: true,
  planStart: true,
  actualStart: true,
  planEnd: true,
  actualEnd: true,
  timeline: true,
  status: true,
};

export function projectBrowseColSpan(
  visibility: ProjectBrowseColumnVisibility,
  showLastViewed = false,
): number {
  let count = 2;
  for (const id of PROJECT_BROWSE_TOGGLEABLE_COLUMNS) {
    if (visibility[id]) count++;
  }
  if (showLastViewed) count++;
  return count;
}

export type ProjectBrowseColumnId =
  | ProjectBrowseToggleableColumnId
  | "name"
  | "actions"
  | "lastViewed";

/** Standard-Spaltenbreiten (px) — Ausgangswerte für Resize. */
export const PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS: Record<ProjectBrowseColumnId, number> = {
  id: 80,
  name: 180,
  planStart: 118,
  actualStart: 118,
  planEnd: 118,
  actualEnd: 118,
  timeline: 120,
  lastViewed: 124,
  status: 132,
  actions: 90,
};

export const PROJECT_BROWSE_MIN_COLUMN_WIDTHS: Partial<Record<ProjectBrowseColumnId, number>> = {
  id: 64,
  name: 120,
  planStart: 108,
  actualStart: 108,
  planEnd: 108,
  actualEnd: 108,
  timeline: 100,
  lastViewed: 108,
  status: 124,
  actions: 84,
};

export const PROJECT_BROWSE_COLUMN_WIDTHS_STORAGE_KEY = "easy-erp:projects-browse-column-widths";

export function projectBrowseVisibleColumnIds(
  visibility: ProjectBrowseColumnVisibility,
  showLastViewed = false,
): ProjectBrowseColumnId[] {
  const ids: ProjectBrowseColumnId[] = [];
  if (visibility.id) ids.push("id");
  ids.push("name");
  if (visibility.planStart) ids.push("planStart");
  if (visibility.actualStart) ids.push("actualStart");
  if (visibility.planEnd) ids.push("planEnd");
  if (visibility.actualEnd) ids.push("actualEnd");
  if (visibility.timeline) ids.push("timeline");
  if (showLastViewed) ids.push("lastViewed");
  if (visibility.status) ids.push("status");
  ids.push("actions");
  return ids;
}
