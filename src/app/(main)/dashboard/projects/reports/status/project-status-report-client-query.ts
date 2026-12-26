export type ProjectStatusReportRow = {
  project_id: string;
  project_name: string;
  project_code: string | null;
  project_status: string;
  last_reported_at: string | null;
  last_status: string | null;
  last_note: string | null;
};

export const PROJECT_STATUS_REPORT_DEFAULT_SORT = "name";
export const PROJECT_STATUS_REPORT_DEFAULT_ORDER = "asc";

export type ProjectStatusReportQueryState = {
  sort: string;
  order: string;
  status: string;
};

export const PROJECT_STATUS_REPORT_DEFAULT_QUERY: ProjectStatusReportQueryState = {
  sort: PROJECT_STATUS_REPORT_DEFAULT_SORT,
  order: PROJECT_STATUS_REPORT_DEFAULT_ORDER,
  status: "",
};

export function projectStatusReportQueryActive(
  params: Partial<ProjectStatusReportQueryState>,
): boolean {
  const status = params.status ?? "";
  const sort = params.sort ?? PROJECT_STATUS_REPORT_DEFAULT_SORT;
  const order = params.order ?? PROJECT_STATUS_REPORT_DEFAULT_ORDER;
  return (
    status !== "" ||
    sort !== PROJECT_STATUS_REPORT_DEFAULT_SORT ||
    order !== PROJECT_STATUS_REPORT_DEFAULT_ORDER
  );
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function normalizeProjectStatusReportStatus(raw: string): string {
  const upper = raw.trim().toUpperCase().replace(/\s+/g, "_");
  if (
    upper === "ACTIVE" ||
    upper === "COMPLETED" ||
    upper === "ON_HOLD" ||
    upper === "CANCELLED" ||
    upper === "ARCHIVED"
  ) {
    return upper;
  }
  return raw;
}

export function filterProjectStatusReportRows(
  rows: ProjectStatusReportRow[],
  options: {
    query?: string;
    status?: string;
    statusLabels?: Record<string, string>;
  },
): ProjectStatusReportRow[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const statusFilter = options.status?.trim() ?? "";

  return rows.filter((row) => {
    const statusKey = normalizeProjectStatusReportStatus(row.project_status);
    const statusLabel = options.statusLabels?.[statusKey] ?? row.project_status;

    if (statusFilter && statusKey !== statusFilter) {
      return false;
    }

    if (!q) return true;

    return [
      row.project_name,
      row.project_code,
      row.project_status,
      statusLabel,
      row.last_status,
      row.last_note,
    ].some((field) => field?.toLowerCase().includes(q));
  });
}

export function sortProjectStatusReportRows(
  rows: ProjectStatusReportRow[],
  sort: string,
  order: string,
): ProjectStatusReportRow[] {
  const mul = order === "desc" ? -1 : 1;
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "code":
        cmp = compareStrings(a.project_code, b.project_code);
        break;
      case "status":
        cmp = compareStrings(
          normalizeProjectStatusReportStatus(a.project_status),
          normalizeProjectStatusReportStatus(b.project_status),
        );
        break;
      case "lastReport":
        cmp = compareStrings(a.last_reported_at, b.last_reported_at);
        break;
      case "lastStatus":
        cmp = compareStrings(a.last_status, b.last_status);
        break;
      case "note":
        cmp = compareStrings(a.last_note, b.last_note);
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
