import type { ProjectFormInitial } from "@/components/projects/ProjectFormDialog";
import { matchesTextColumnFilter } from "@/lib/ui/text-column-filter-options";
import type { ProjectBrowseRow } from "./load-project-browse-data";

export const PROJECTS_BROWSE_DEFAULT_SORT = "name";
export const PROJECTS_BROWSE_DEFAULT_ORDER = "asc";

export type ProjectsBrowseQueryState = {
  sort: string;
  order: string;
  status: string;
  date_from: string;
  date_to: string;
  filter_code: string;
  filter_name: string;
};

export const PROJECTS_BROWSE_DEFAULT_QUERY: ProjectsBrowseQueryState = {
  sort: PROJECTS_BROWSE_DEFAULT_SORT,
  order: PROJECTS_BROWSE_DEFAULT_ORDER,
  status: "",
  date_from: "",
  date_to: "",
  filter_code: "",
  filter_name: "",
};

export function projectsBrowseQueryActive(
  params: Partial<ProjectsBrowseQueryState>,
): boolean {
  const status = params.status ?? "";
  const dateFrom = params.date_from ?? "";
  const dateTo = params.date_to ?? "";
  const sort = params.sort ?? PROJECTS_BROWSE_DEFAULT_SORT;
  const order = params.order ?? PROJECTS_BROWSE_DEFAULT_ORDER;
  const filterCode = params.filter_code ?? "";
  const filterName = params.filter_name ?? "";
  return (
    status !== "" ||
    dateFrom !== "" ||
    dateTo !== "" ||
    filterCode !== "" ||
    filterName !== "" ||
    sort !== PROJECTS_BROWSE_DEFAULT_SORT ||
    order !== PROJECTS_BROWSE_DEFAULT_ORDER
  );
}

export function resolveProjectBrowseStatus(row: ProjectBrowseRow): string {
  // Archiviert schlägt den Projektstatus: ein archiviertes Projekt mit Status
  // „Aktiv“ soll in der Liste nicht als aktiv erscheinen.
  if (row.is_active === false) return "ARCHIVED";
  return row.status ?? "ACTIVE";
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function rowStartDate(row: ProjectBrowseRow, view?: ProjectFormInitial): string | null {
  return row.start_date ?? view?.start_date ?? null;
}

function rowEndDate(row: ProjectBrowseRow, view?: ProjectFormInitial): string | null {
  return row.end_date ?? view?.end_date ?? null;
}

function rowActualStart(row: ProjectBrowseRow, view?: ProjectFormInitial): string | null {
  return row.actual_start_date ?? view?.actual_start_date ?? null;
}

function rowActualEnd(row: ProjectBrowseRow, view?: ProjectFormInitial): string | null {
  return row.actual_end_date ?? view?.actual_end_date ?? null;
}

export function filterProjectBrowseRows(
  rows: ProjectBrowseRow[],
  options: {
    query?: string;
    projectViewById?: Record<string, ProjectFormInitial>;
    status?: string;
    date_from?: string;
    date_to?: string;
    filter_code?: string;
    filter_name?: string;
  },
): ProjectBrowseRow[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const statusFilter = options.status?.trim() ?? "";
  const dateFrom = options.date_from?.trim() ?? "";
  const dateTo = options.date_to?.trim() ?? "";

  return rows.filter((row) => {
    const view = options.projectViewById?.[row.id];

    if (!matchesTextColumnFilter(row.code, options.filter_code)) return false;
    if (!matchesTextColumnFilter(row.name, options.filter_name)) return false;

    if (q) {
      const matchesQuery = [row.name, row.code, row.id, view?.customer_name].some((field) =>
        field?.toLowerCase().includes(q),
      );
      if (!matchesQuery) return false;
    }

    if (statusFilter && resolveProjectBrowseStatus(row) !== statusFilter) {
      return false;
    }

    const startDate = rowStartDate(row, view);
    if (dateFrom && (!startDate || startDate < dateFrom)) {
      return false;
    }

    const endDate = rowEndDate(row, view);
    if (dateTo && (!endDate || endDate > dateTo)) {
      return false;
    }

    return true;
  });
}

export function sortProjectBrowseRows(
  rows: ProjectBrowseRow[],
  sort: string,
  order: string,
  projectViewById?: Record<string, ProjectFormInitial>,
): ProjectBrowseRow[] {
  const mul = order === "desc" ? -1 : 1;
  const sorted = [...rows];

  sorted.sort((a, b) => {
    const viewA = projectViewById?.[a.id];
    const viewB = projectViewById?.[b.id];

    let cmp = 0;
    switch (sort) {
      case "code":
        cmp = compareStrings(a.code, b.code);
        break;
      case "start_date":
        cmp = compareStrings(rowStartDate(a, viewA), rowStartDate(b, viewB));
        break;
      case "end_date":
        cmp = compareStrings(rowEndDate(a, viewA), rowEndDate(b, viewB));
        break;
      case "actual_start_date":
        cmp = compareStrings(rowActualStart(a, viewA), rowActualStart(b, viewB));
        break;
      case "actual_end_date":
        cmp = compareStrings(rowActualEnd(a, viewA), rowActualEnd(b, viewB));
        break;
      case "name":
      default:
        cmp = compareStrings(a.name, b.name);
        break;
    }

    return cmp * mul;
  });

  return sorted;
}
