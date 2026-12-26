import type { TableSortOrder } from "@/components/ui/app-table-column-header";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import { serializeFinanceManagementLayerQuery } from "@/lib/finance/finance-management-layer-query";
import {
  annotateManagementLayerGroupSpans,
  defaultManagementLayerGroupOrder,
  type ManagementLayerGroupKey,
  type ManagementLayerTableRow,
} from "@/lib/finance/management-layer-table-rows";
import { Routes } from "@/lib/routes";

export type ManagementLayerSortColumn = "group" | "module" | "role" | "note";

export type ManagementLayerBrowseRow = ManagementLayerTableRow & {
  showGroupCell: boolean;
  groupRowSpan: number;
};

export type ManagementLayerTableViewParams = {
  searchQuery: string;
  groupFilter: ManagementLayerGroupKey | "";
  sortCol: ManagementLayerSortColumn;
  sortOrder: TableSortOrder;
};

const VALID_GROUP_FILTERS = new Set<ManagementLayerGroupKey>([
  "primary",
  "deepDive",
  "positioning",
  "specialist",
  "operational",
]);

export function buildManagementLayerHref(query: CentralSteeringQuery): string {
  const qs = serializeFinanceManagementLayerQuery(query).toString();
  return qs ? `${Routes.finance.steering}?${qs}` : Routes.finance.steering;
}

export function managementLayerFiltersActive(
  query: CentralSteeringQuery,
  defaults: Pick<CentralSteeringQuery, "asOf" | "processFrom" | "processTo">,
  clientFilters?: { groupKey?: string },
): boolean {
  return Boolean(
    query.asOf !== defaults.asOf ||
      query.processFrom !== defaults.processFrom ||
      query.processTo !== defaults.processTo ||
      query.customerId ||
      query.vendorId ||
      query.legalEntityId ||
      query.apStatus ||
      clientFilters?.groupKey,
  );
}

export function filterManagementLayerRows(
  rows: readonly ManagementLayerTableRow[],
  searchQuery: string,
  groupKey?: ManagementLayerGroupKey | "",
): ManagementLayerTableRow[] {
  const q = searchQuery.trim().toLowerCase();
  return rows.filter((row) => {
    if (groupKey && row.groupKey !== groupKey) return false;
    if (!q) return true;
    return row.searchText.toLowerCase().includes(q);
  });
}

export function sortManagementLayerRows(
  rows: readonly ManagementLayerTableRow[],
  sortCol: ManagementLayerSortColumn,
  sortOrder: TableSortOrder,
): ManagementLayerTableRow[] {
  const mul = sortOrder === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    switch (sortCol) {
      case "group":
        return mul * defaultManagementLayerGroupOrder(a, b);
      case "module":
        return mul * a.moduleLabel.localeCompare(b.moduleLabel, undefined, { sensitivity: "base" });
      case "role":
        return mul * a.roleLabel.localeCompare(b.roleLabel, undefined, { sensitivity: "base" });
      case "note":
        return mul * a.note.localeCompare(b.note, undefined, { sensitivity: "base" });
      default:
        return 0;
    }
  });
}

export function shouldGroupManagementLayerGroups(
  sortCol: ManagementLayerSortColumn,
  sortOrder: TableSortOrder,
  groupKey?: ManagementLayerGroupKey | "",
): boolean {
  return sortCol === "group" && sortOrder === "asc" && !groupKey;
}

export function resolveManagementLayerDisplayRows(
  allRows: readonly ManagementLayerTableRow[],
  view: ManagementLayerTableViewParams,
): ManagementLayerBrowseRow[] {
  const filtered = filterManagementLayerRows(allRows, view.searchQuery, view.groupFilter || undefined);
  const sorted = sortManagementLayerRows(filtered, view.sortCol, view.sortOrder);
  if (
    shouldGroupManagementLayerGroups(view.sortCol, view.sortOrder, view.groupFilter || undefined)
  ) {
    return annotateManagementLayerGroupSpans(sorted);
  }
  return sorted.map((row) => ({ ...row, showGroupCell: true, groupRowSpan: 1 }));
}

export function parseManagementLayerGroupFilter(value: string): ManagementLayerGroupKey | "" {
  return VALID_GROUP_FILTERS.has(value as ManagementLayerGroupKey)
    ? (value as ManagementLayerGroupKey)
    : "";
}
