export type ProjectMilestonesReportRow = {
  id: string;
  project_id: string;
  project_name: string;
  project_code: string | null;
  title: string;
  due_date: string | null;
  overdue: boolean;
};

export const PROJECT_MILESTONES_REPORT_DEFAULT_SORT = "due";
export const PROJECT_MILESTONES_REPORT_DEFAULT_ORDER = "asc";

export type ProjectMilestonesReportQueryState = {
  sort: string;
  order: string;
  overdue: string;
};

export const PROJECT_MILESTONES_REPORT_DEFAULT_QUERY: ProjectMilestonesReportQueryState = {
  sort: PROJECT_MILESTONES_REPORT_DEFAULT_SORT,
  order: PROJECT_MILESTONES_REPORT_DEFAULT_ORDER,
  overdue: "",
};

export function projectMilestonesReportQueryActive(
  params: Partial<ProjectMilestonesReportQueryState>,
): boolean {
  const overdue = params.overdue ?? "";
  const sort = params.sort ?? PROJECT_MILESTONES_REPORT_DEFAULT_SORT;
  const order = params.order ?? PROJECT_MILESTONES_REPORT_DEFAULT_ORDER;
  return (
    overdue !== "" ||
    sort !== PROJECT_MILESTONES_REPORT_DEFAULT_SORT ||
    order !== PROJECT_MILESTONES_REPORT_DEFAULT_ORDER
  );
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function compareBooleans(a: boolean, b: boolean): number {
  if (a === b) return 0;
  return a ? 1 : -1;
}

export function filterProjectMilestonesReportRows(
  rows: ProjectMilestonesReportRow[],
  options: {
    query?: string;
    overdue?: string;
    overdueLabels?: { yes: string; no: string };
  },
): ProjectMilestonesReportRow[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const overdueFilter = options.overdue?.trim() ?? "";

  return rows.filter((row) => {
    if (overdueFilter === "yes" && !row.overdue) return false;
    if (overdueFilter === "no" && row.overdue) return false;

    if (!q) return true;

    const overdueLabel = row.overdue
      ? options.overdueLabels?.yes ?? "yes"
      : options.overdueLabels?.no ?? "no";

    return [row.project_name, row.project_code, row.title, overdueLabel].some((field) =>
      field?.toLowerCase().includes(q),
    );
  });
}

export function sortProjectMilestonesReportRows(
  rows: ProjectMilestonesReportRow[],
  sort: string,
  order: string,
): ProjectMilestonesReportRow[] {
  const mul = order === "desc" ? -1 : 1;
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "code":
        cmp = compareStrings(a.project_code, b.project_code);
        break;
      case "milestone":
        cmp = compareStrings(a.title, b.title);
        break;
      case "due":
        cmp = compareStrings(a.due_date, b.due_date);
        break;
      case "overdue":
        cmp = compareBooleans(a.overdue, b.overdue);
        break;
      case "name":
      default:
        cmp = compareStrings(a.project_name, b.project_name);
        break;
    }
    return cmp * mul;
  });

  return sorted;
}
