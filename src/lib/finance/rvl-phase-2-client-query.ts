import type { TableSortOrder } from "@/components/ui/app-table-column-header";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import { serializeReceivablesVsLiabilitiesPhase2Query } from "@/lib/finance/receivables-vs-liabilities-phase-2-query";
import type { RvlPhase2BrowseColumnId } from "@/lib/finance/rvl-phase-2-ui-patterns";
import {
  annotateRvlPhase2SectionSpans,
  defaultRvlSectionOrder,
  type RvlAmountCell,
  type RvlPhase2TableRow,
  type RvlSectionKey,
} from "@/lib/finance/rvl-phase-2-table-rows";
import { Routes } from "@/lib/routes";

export type RvlPhase2SortColumn = "section" | "metric" | "receivables" | "liabilities" | "count";

export type RvlPhase2BrowseRow = RvlPhase2TableRow & {
  showSectionCell: boolean;
  sectionRowSpan: number;
};

export type RvlPhase2TableViewParams = {
  searchQuery: string;
  sectionFilter: RvlSectionKey | "";
  sortCol: RvlPhase2SortColumn;
  sortOrder: TableSortOrder;
  visibleColumns: RvlPhase2BrowseColumnId[];
};

const DEFAULT_SORT_COL: RvlPhase2SortColumn = "section";
const DEFAULT_SORT_ORDER: TableSortOrder = "asc";

export const RVL_EXPORT_COLUMN_IDS: RvlPhase2BrowseColumnId[] = [
  "section",
  "metric",
  "receivables",
  "liabilities",
  "count",
];

const VALID_SORT_COLUMNS = new Set<RvlPhase2SortColumn>([
  "section",
  "metric",
  "receivables",
  "liabilities",
  "count",
]);

const VALID_SECTION_FILTERS = new Set<RvlSectionKey | "">([
  "",
  "snapshotReceivables",
  "snapshotLiabilities",
  "due",
  "aging",
]);

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

function parseVisibleExportColumns(raw: string): RvlPhase2BrowseColumnId[] {
  if (!raw.trim()) return [...RVL_EXPORT_COLUMN_IDS];
  const parsed = raw
    .split(",")
    .map((part) => part.trim())
    .filter((part): part is RvlPhase2BrowseColumnId =>
      RVL_EXPORT_COLUMN_IDS.includes(part as RvlPhase2BrowseColumnId),
    );
  return parsed.length > 0 ? parsed : [...RVL_EXPORT_COLUMN_IDS];
}

export function parseRvlPhase2TableViewParams(
  sp: Record<string, string | string[] | undefined>,
): RvlPhase2TableViewParams {
  const sortRaw = getSingle(sp, "sort");
  const sortCol = VALID_SORT_COLUMNS.has(sortRaw as RvlPhase2SortColumn)
    ? (sortRaw as RvlPhase2SortColumn)
    : DEFAULT_SORT_COL;
  const sortOrder = getSingle(sp, "order") === "desc" ? "desc" : "asc";
  const sectionRaw = getSingle(sp, "section");
  const sectionFilter = VALID_SECTION_FILTERS.has(sectionRaw as RvlSectionKey | "")
    ? (sectionRaw as RvlSectionKey | "")
    : "";

  return {
    searchQuery: getSingle(sp, "q"),
    sectionFilter,
    sortCol,
    sortOrder,
    visibleColumns: parseVisibleExportColumns(getSingle(sp, "cols")),
  };
}

export function appendRvlPhase2TableViewParams(
  params: URLSearchParams,
  view: RvlPhase2TableViewParams,
): void {
  if (view.searchQuery.trim()) params.set("q", view.searchQuery.trim());
  if (view.sectionFilter) params.set("section", view.sectionFilter);
  if (view.sortCol !== DEFAULT_SORT_COL) params.set("sort", view.sortCol);
  if (view.sortOrder !== DEFAULT_SORT_ORDER) params.set("order", view.sortOrder);
  params.set("cols", view.visibleColumns.join(","));
}

export function buildRvlPhase2ExportHref(
  query: CentralSteeringQuery,
  view: RvlPhase2TableViewParams,
): string {
  const params = serializeReceivablesVsLiabilitiesPhase2Query(query);
  appendRvlPhase2TableViewParams(params, view);
  const qs = params.toString();
  return `${Routes.finance.steeringStockExportCsv}${qs ? `?${qs}` : ""}`;
}

export function buildRvlPhase2Href(query: CentralSteeringQuery): string {
  const params = serializeReceivablesVsLiabilitiesPhase2Query(query);
  const qs = params.toString();
  return qs ? `${Routes.finance.steering}?${qs}` : Routes.finance.steering;
}

export function rvlPhase2FiltersActive(
  query: CentralSteeringQuery,
  defaults: Pick<CentralSteeringQuery, "asOf" | "processFrom" | "processTo">,
  clientFilters?: { sectionKey?: string },
): boolean {
  return Boolean(
    query.asOf !== defaults.asOf ||
      query.processFrom !== defaults.processFrom ||
      query.processTo !== defaults.processTo ||
      query.customerId ||
      query.vendorId ||
      query.legalEntityId ||
      query.apStatus ||
      clientFilters?.sectionKey,
  );
}

export function filterRvlPhase2Rows(
  rows: readonly RvlPhase2TableRow[],
  searchQuery: string,
  sectionKey?: RvlSectionKey | "",
): RvlPhase2TableRow[] {
  const q = searchQuery.trim().toLowerCase();
  return rows.filter((row) => {
    if (sectionKey && row.sectionKey !== sectionKey) return false;
    if (!q) return true;
    return row.searchText.toLowerCase().includes(q);
  });
}

function amountSortKey(cell: RvlAmountCell): number {
  if (cell.kind === "empty") return -1;
  if (cell.kind === "minor") return cell.minor;
  const unified = cell.aggregate.unifiedSumMinor;
  if (unified != null) return unified;
  return cell.aggregate.byCurrency.reduce((sum, slice) => sum + slice.sumMinor, 0);
}

function countSortKey(row: RvlPhase2TableRow): number {
  return Math.max(row.receivablesCount ?? -1, row.liabilitiesCount ?? -1);
}

export function sortRvlPhase2Rows(
  rows: readonly RvlPhase2TableRow[],
  sortCol: RvlPhase2SortColumn,
  sortOrder: TableSortOrder,
): RvlPhase2TableRow[] {
  const mul = sortOrder === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    switch (sortCol) {
      case "section":
        return mul * defaultRvlSectionOrder(a, b);
      case "metric":
        return (
          mul * a.metricLabel.localeCompare(b.metricLabel, undefined, { sensitivity: "base" })
        );
      case "receivables":
        return mul * (amountSortKey(a.receivables) - amountSortKey(b.receivables));
      case "liabilities":
        return mul * (amountSortKey(a.liabilities) - amountSortKey(b.liabilities));
      case "count":
        return mul * (countSortKey(a) - countSortKey(b));
      default:
        return 0;
    }
  });
}

export function shouldGroupRvlPhase2Sections(
  sortCol: RvlPhase2SortColumn,
  sortOrder: TableSortOrder,
  sectionKey?: RvlSectionKey | "",
): boolean {
  return sortCol === "section" && sortOrder === "asc" && !sectionKey;
}

export function flattenRvlPhase2SectionCells(
  rows: readonly RvlPhase2TableRow[],
): RvlPhase2BrowseRow[] {
  return rows.map((row) => ({ ...row, showSectionCell: true, sectionRowSpan: 1 }));
}

export function resolveRvlPhase2DisplayRows(
  allRows: readonly RvlPhase2TableRow[],
  view: Pick<
    RvlPhase2TableViewParams,
    "searchQuery" | "sectionFilter" | "sortCol" | "sortOrder"
  >,
): RvlPhase2BrowseRow[] {
  const filtered = filterRvlPhase2Rows(
    allRows,
    view.searchQuery,
    view.sectionFilter || undefined,
  );
  const sorted = sortRvlPhase2Rows(filtered, view.sortCol, view.sortOrder);
  if (shouldGroupRvlPhase2Sections(view.sortCol, view.sortOrder, view.sectionFilter || undefined)) {
    return annotateRvlPhase2SectionSpans(sorted);
  }
  return flattenRvlPhase2SectionCells(sorted);
}
