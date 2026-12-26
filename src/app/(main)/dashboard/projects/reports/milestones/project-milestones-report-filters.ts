export type ProjectMilestonesReportRow = {
  id: string;
  project_id: string;
  project_name: string;
  project_code: string | null;
  title: string;
  due_date: string | null;
  overdue: boolean;
};

export type ProjectMilestonesSortField = "due" | "project" | "milestone";

export const PROJECT_MILESTONES_DEFAULT_SORT_FIELD: ProjectMilestonesSortField = "due";
export const PROJECT_MILESTONES_DEFAULT_ORDER = "asc";

export function parseProjectMilestonesSort(
  sortRaw?: string,
  orderRaw?: string,
): { field: ProjectMilestonesSortField; order: "asc" | "desc" } {
  const order = orderRaw === "desc" ? "desc" : "asc";

  if (sortRaw === "project" || sortRaw === "milestone" || sortRaw === "due") {
    return { field: sortRaw, order };
  }

  // Legacy: sort=asc|desc meant due-date direction only.
  if (sortRaw === "desc") return { field: "due", order: "desc" };
  return { field: PROJECT_MILESTONES_DEFAULT_SORT_FIELD, order };
}

export function sortProjectMilestonesReportRows(
  rows: ProjectMilestonesReportRow[],
  field: ProjectMilestonesSortField,
  order: "asc" | "desc",
): ProjectMilestonesReportRow[] {
  const dir = order === "desc" ? -1 : 1;

  return [...rows].sort((a, b) => {
    let cmp = 0;
    switch (field) {
      case "project":
        cmp = a.project_name.localeCompare(b.project_name, undefined, { sensitivity: "base" });
        break;
      case "milestone":
        cmp = a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
        break;
      case "due":
      default: {
        const aMs = a.due_date ? new Date(a.due_date).getTime() : Number.POSITIVE_INFINITY;
        const bMs = b.due_date ? new Date(b.due_date).getTime() : Number.POSITIVE_INFINITY;
        return (aMs - bMs) * dir;
      }
    }
    return cmp * dir;
  });
}
