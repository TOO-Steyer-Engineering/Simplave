import type { SiteLogQualityStatus } from "@/lib/projects/site-log-quality";
import { matchesTextColumnFilter } from "@/lib/ui/text-column-filter-options";
import type { SiteLogOverviewRow } from "./site-logs-overview-types";

export function matchesSiteLogsProjectFilter(
  row: SiteLogOverviewRow,
  filter: string,
): boolean {
  if (filter === "all") return true;
  if (filter === "archived") return !row.is_active;
  return row.is_active;
}

export function matchesSiteLogsQualityFilter(
  row: SiteLogOverviewRow,
  quality: string,
): boolean {
  if (!quality) return true;
  return row.quality_status === quality;
}

export function matchesSiteLogsPlanFilter(row: SiteLogOverviewRow, plan: string): boolean {
  if (!plan) return true;
  if (plan === "yes") return row.has_plan;
  if (plan === "no") return !row.has_plan;
  return true;
}

export function matchesSiteLogsLastToFilter(
  row: SiteLogOverviewRow,
  lastTo: string,
): boolean {
  const trimmed = lastTo.trim();
  if (!trimmed) return true;
  if (!row.last_occurred_at) return true;
  const entry = new Date(row.last_occurred_at);
  const cutoff = new Date(`${trimmed}T23:59:59.999`);
  if (Number.isNaN(entry.getTime()) || Number.isNaN(cutoff.getTime())) return true;
  return entry.getTime() <= cutoff.getTime();
}

export function matchesSiteLogsEntriesMinFilter(
  row: SiteLogOverviewRow,
  entriesMin: string,
): boolean {
  const trimmed = entriesMin.trim();
  if (!trimmed) return true;
  const min = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(min)) return true;
  return row.entries_last_30_days >= min;
}

export function matchesSiteLogsProjectNameFilter(
  row: SiteLogOverviewRow,
  filterProjectName: string,
): boolean {
  return matchesTextColumnFilter(row.project_name, filterProjectName);
}

export function phaseProgressPct(row: SiteLogOverviewRow): number | null {
  if (row.phase_total_count <= 0) return null;
  return Math.round((row.phase_done_count / row.phase_total_count) * 100);
}

export function sortSiteLogsOverviewRows(
  rows: SiteLogOverviewRow[],
  sort: string,
  order: string,
): SiteLogOverviewRow[] {
  const asc = order !== "desc";
  const dir = asc ? 1 : -1;

  return [...rows].sort((a, b) => {
    switch (sort) {
      case "last_entry": {
        const aMs = a.last_occurred_at ? new Date(a.last_occurred_at).getTime() : -1;
        const bMs = b.last_occurred_at ? new Date(b.last_occurred_at).getTime() : -1;
        return (aMs - bMs) * dir;
      }
      case "entries_30d":
        return (a.entries_last_30_days - b.entries_last_30_days) * dir;
      case "phase_progress": {
        const aPct = phaseProgressPct(a) ?? -1;
        const bPct = phaseProgressPct(b) ?? -1;
        return (aPct - bPct) * dir;
      }
      case "plan":
        return (Number(a.has_plan) - Number(b.has_plan)) * dir;
      case "quality": {
        const rank: Record<SiteLogQualityStatus, number> = {
          critical: 0,
          warning: 1,
          none: 2,
          good: 3,
        };
        return (rank[a.quality_status] - rank[b.quality_status]) * dir;
      }
      case "name":
      default:
        return a.project_name.localeCompare(b.project_name, undefined, { sensitivity: "base" }) * dir;
    }
  });
}

export function filterAndSortSiteLogsOverviewRows(
  rows: SiteLogOverviewRow[],
  params: {
    filter: string;
    sort: string;
    order: string;
    quality: string;
    plan: string;
    last_to: string;
    entries_min: string;
    filter_project_name: string;
  },
): SiteLogOverviewRow[] {
  const filtered = rows.filter(
    (row) =>
      matchesSiteLogsProjectFilter(row, params.filter) &&
      matchesSiteLogsProjectNameFilter(row, params.filter_project_name) &&
      matchesSiteLogsQualityFilter(row, params.quality) &&
      matchesSiteLogsPlanFilter(row, params.plan) &&
      matchesSiteLogsLastToFilter(row, params.last_to) &&
      matchesSiteLogsEntriesMinFilter(row, params.entries_min),
  );
  return sortSiteLogsOverviewRows(filtered, params.sort, params.order);
}
