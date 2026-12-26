import { describe, expect, it } from "vitest";
import {
  filterAndSortSiteLogsOverviewRows,
  matchesSiteLogsEntriesMinFilter,
  matchesSiteLogsPlanFilter,
  matchesSiteLogsQualityFilter,
} from "../site-logs-overview-filters";
import type { SiteLogOverviewRow } from "../site-logs-overview-types";

function row(partial: Partial<SiteLogOverviewRow> = {}): SiteLogOverviewRow {
  return {
    project_id: "p1",
    project_code: null,
    project_name: "Alpha",
    is_active: true,
    last_occurred_at: "2026-06-01T10:00:00Z",
    entries_last_30_days: 5,
    phase_done_count: 1,
    phase_total_count: 2,
    has_plan: true,
    quality_status: "good",
    ...partial,
  };
}

describe("site-logs-overview-filters", () => {
  it("filters by quality and plan", () => {
    const rows = [
      row({ project_id: "a", quality_status: "good", has_plan: true }),
      row({ project_id: "b", quality_status: "critical", has_plan: false, project_name: "Beta" }),
    ];
    const result = filterAndSortSiteLogsOverviewRows(rows, {
      filter: "all",
      sort: "name",
      order: "asc",
      quality: "critical",
      plan: "no",
      last_to: "",
      entries_min: "",
      filter_project_name: "",
    });
    expect(result).toHaveLength(1);
    expect(result[0].project_id).toBe("b");
  });

  it("filters minimum entries and sorts by entries", () => {
    const rows = [
      row({ project_id: "a", entries_last_30_days: 2, project_name: "B" }),
      row({ project_id: "b", entries_last_30_days: 8, project_name: "A" }),
    ];
    expect(matchesSiteLogsEntriesMinFilter(rows[0], "3")).toBe(false);
    expect(matchesSiteLogsEntriesMinFilter(rows[1], "3")).toBe(true);
    const result = filterAndSortSiteLogsOverviewRows(rows, {
      filter: "all",
      sort: "entries_30d",
      order: "desc",
      quality: "",
      plan: "",
      last_to: "",
      entries_min: "3",
      filter_project_name: "",
    });
    expect(result.map((r) => r.project_id)).toEqual(["b"]);
  });

  it("matches plan and quality helpers", () => {
    const sample = row({ has_plan: false, quality_status: "warning" });
    expect(matchesSiteLogsPlanFilter(sample, "no")).toBe(true);
    expect(matchesSiteLogsPlanFilter(sample, "yes")).toBe(false);
    expect(matchesSiteLogsQualityFilter(sample, "warning")).toBe(true);
    expect(matchesSiteLogsQualityFilter(sample, "good")).toBe(false);
  });
});
