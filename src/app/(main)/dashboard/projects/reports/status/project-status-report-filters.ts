import type { ProjectStatusReportRow } from "./project-status-report-types";
import { matchesTextColumnFilter } from "@/lib/ui/text-column-filter-options";

/** URL-Wert für Status außerhalb ACTIVE/COMPLETED/ON_HOLD/CANCELLED sowie leer. */
export const PROJECT_STATUS_REPORT_NONE = "none";

export const PROJECT_STATUS_FILTER_VALUES = [
  "ACTIVE",
  "COMPLETED",
  "ON_HOLD",
  "CANCELLED",
] as const;

export type ProjectStatusFilterValue = (typeof PROJECT_STATUS_FILTER_VALUES)[number];

export function normalizeProjectStatusValue(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  return raw.trim().toUpperCase().replace(/\s+/g, "_");
}

export function isPrimaryProjectStatus(
  status: string | null,
): status is ProjectStatusFilterValue {
  return (
    status !== null &&
    (PROJECT_STATUS_FILTER_VALUES as readonly string[]).includes(status)
  );
}

/** Badge-Schlüssel wie in der Status-Spalte der Tabelle. */
export function resolveProjectStatusBadgeKey(
  raw: string | null | undefined,
): string | null {
  return normalizeProjectStatusValue(raw);
}

/** Anzeige-Label für Projektstatus (z. B. ON_HOLD → „Pausiert“). */
export function formatProjectStatusLabel(
  raw: string | null | undefined,
  labels: Record<string, string>,
): string | null {
  if (!raw?.trim()) return null;
  const key = resolveProjectStatusBadgeKey(raw);
  if (key && key in labels) return labels[key]!;
  return raw;
}

export function matchesStatusReportCodeFilter(
  row: ProjectStatusReportRow,
  codeFilter: string,
): boolean {
  return matchesTextColumnFilter(row.project_code, codeFilter);
}

export function matchesStatusReportNameFilter(
  row: ProjectStatusReportRow,
  nameFilter: string,
): boolean {
  return matchesTextColumnFilter(row.project_name, nameFilter);
}

export function matchesStatusReportFilter(
  row: ProjectStatusReportRow,
  statusFilter: string,
): boolean {
  if (!statusFilter) return true;

  const badgeKey = resolveProjectStatusBadgeKey(row.project_status);

  if (statusFilter === PROJECT_STATUS_REPORT_NONE) {
    if (badgeKey === null) return true;
    return !isPrimaryProjectStatus(badgeKey);
  }

  const target = statusFilter.toUpperCase();
  return badgeKey === target;
}

export function filterStatusReportRowsByStatus(
  rows: ProjectStatusReportRow[],
  statusFilter: string,
): ProjectStatusReportRow[] {
  return rows.filter((row) => matchesStatusReportFilter(row, statusFilter));
}

export function sortProjectStatusReportRows(
  rows: ProjectStatusReportRow[],
  sort: string,
  order: string,
): ProjectStatusReportRow[] {
  const dir = order === "desc" ? -1 : 1;

  return [...rows].sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "code":
        cmp = (a.project_code ?? "").localeCompare(b.project_code ?? "", undefined, {
          sensitivity: "base",
        });
        break;
      case "updated_at": {
        const aMs = a.last_reported_at ? new Date(a.last_reported_at).getTime() : -1;
        const bMs = b.last_reported_at ? new Date(b.last_reported_at).getTime() : -1;
        return (aMs - bMs) * dir;
      }
      case "note":
        cmp = (a.last_note ?? "").localeCompare(b.last_note ?? "", undefined, {
          sensitivity: "base",
        });
        break;
      case "name":
      default:
        cmp = a.project_name.localeCompare(b.project_name, undefined, { sensitivity: "base" });
        break;
    }
    return cmp * dir;
  });
}
