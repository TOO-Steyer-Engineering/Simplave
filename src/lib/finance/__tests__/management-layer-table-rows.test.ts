import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { loadManagementLayerPageData } from "@/lib/finance/finance-management-layer-loader";
import {
  annotateManagementLayerGroupSpans,
  buildManagementLayerTableRows,
} from "@/lib/finance/management-layer-table-rows";
import { resolveManagementLayerDisplayRows } from "@/lib/finance/management-layer-client-query";

const labels = {
  primaryTitle: "Primary",
  deepDiveTitle: "Deep dive",
  positioningTitle: "Positioning",
  specialistTitle: "Specialist",
  operationalTitle: "Operational",
  entryBadge: "Primary entry",
  secondaryEntryNote: "Secondary",
  deepDiveBadge: "Deep dive",
  deepDiveRoleLine: "Deep dive note",
  positioningBadge: "Read-only",
  positioningRoleLine: "Positioning note",
  specialistBadge: "Specialist",
  operationalIntro: "Operational intro",
  entryRoleLinePrimary: "Primary note",
  entryRoleLineSecondary: "Secondary note",
  drilldownBadge: "Drilldown",
};

describe("management-layer-table-rows", () => {
  it("flattens loader data into browse rows with query string on hrefs", () => {
    const data = loadManagementLayerPageData({
      asOf: "2025-01-15",
      processFrom: "2025-01-01",
      processTo: "2025-01-31",
    });
    const rows = buildManagementLayerTableRows(
      data,
      { [Routes.finance.root]: "Finance overview" },
      labels,
    );
    expect(rows.length).toBeGreaterThan(8);
    expect(rows[0].groupKey).toBe("primary");
    expect(rows[0].href).toContain("asOf=2025-01-15");
  });

  it("groups rows by category when sorted by group asc", () => {
    const data = loadManagementLayerPageData({
      asOf: "2025-01-15",
      processFrom: "2025-01-01",
      processTo: "2025-01-31",
    });
    const rows = buildManagementLayerTableRows(data, {}, labels);
    const display = resolveManagementLayerDisplayRows(rows, {
      searchQuery: "",
      groupFilter: "",
      sortCol: "group",
      sortOrder: "asc",
    });
    const spanned = annotateManagementLayerGroupSpans(display);
    const primaryRows = spanned.filter((r) => r.groupKey === "primary");
    expect(primaryRows.filter((r) => r.showGroupCell).length).toBe(1);
    expect(primaryRows[0]?.groupRowSpan).toBe(primaryRows.length);
  });
});
