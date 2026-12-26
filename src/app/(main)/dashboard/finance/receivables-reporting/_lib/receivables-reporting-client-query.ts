import type { TableSortOrder } from "@/components/ui/app-table-column-header";
import type { ReceivablesReportingBrowseColumnId } from "@/lib/finance/receivables-reporting-ui-patterns";
import {
  annotateReceivablesReportingSectionSpans,
  defaultReceivablesReportingSectionOrder,
  type ReceivablesReportingAmount,
  type ReceivablesReportingSectionKey,
  type ReceivablesReportingTableRow,
} from "@/lib/finance/receivables-reporting-table-rows";
import { Routes } from "@/lib/routes";

export type ReceivablesReportingSortColumn =
  | "section"
  | "metric"
  | "count"
  | "amount"
  | "drill";

export type ReceivablesReportingBrowseRow = ReceivablesReportingTableRow & {
  showSectionCell: boolean;
  sectionRowSpan: number;
};

export type ReceivablesReportingTableViewParams = {
  searchQuery: string;
  sectionFilter: ReceivablesReportingSectionKey | "";
  sortCol: ReceivablesReportingSortColumn;
  sortOrder: TableSortOrder;
  visibleColumns: ReceivablesReportingBrowseColumnId[];
};

const DEFAULT_SORT_COL: ReceivablesReportingSortColumn = "section";
const DEFAULT_SORT_ORDER: TableSortOrder = "asc";

export const RR_EXPORT_COLUMN_IDS: ReceivablesReportingBrowseColumnId[] = [
  "section",
  "metric",
  "count",
  "amount",
  "drill",
];

const VALID_SORT_COLUMNS = new Set<ReceivablesReportingSortColumn>([
  "section",
  "metric",
  "count",
  "amount",
  "drill",
]);

const VALID_SECTION_FILTERS = new Set<ReceivablesReportingSectionKey | "">([
  "",
  "summary",
  "triage",
  "dunning",
  "aging",
  "status",
  "drilldown",
]);

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

function parseVisibleExportColumns(raw: string): ReceivablesReportingBrowseColumnId[] {
  if (!raw.trim()) return [...RR_EXPORT_COLUMN_IDS];
  const parsed = raw
    .split(",")
    .map((part) => part.trim())
    .filter((part): part is ReceivablesReportingBrowseColumnId =>
      RR_EXPORT_COLUMN_IDS.includes(part as ReceivablesReportingBrowseColumnId),
    );
  return parsed.length > 0 ? parsed : [...RR_EXPORT_COLUMN_IDS];
}

export function parseReceivablesReportingTableViewParams(
  sp: Record<string, string | string[] | undefined>,
): ReceivablesReportingTableViewParams {
  const sortRaw = getSingle(sp, "sort");
  const sortCol = VALID_SORT_COLUMNS.has(sortRaw as ReceivablesReportingSortColumn)
    ? (sortRaw as ReceivablesReportingSortColumn)
    : DEFAULT_SORT_COL;
  const sortOrder = getSingle(sp, "order") === "desc" ? "desc" : "asc";
  const sectionRaw = getSingle(sp, "section");
  const sectionFilter = VALID_SECTION_FILTERS.has(sectionRaw as ReceivablesReportingSectionKey | "")
    ? (sectionRaw as ReceivablesReportingSectionKey | "")
    : "";

  return {
    searchQuery: getSingle(sp, "q"),
    sectionFilter,
    sortCol,
    sortOrder,
    visibleColumns: parseVisibleExportColumns(getSingle(sp, "cols")),
  };
}

export function appendReceivablesReportingTableViewParams(
  params: URLSearchParams,
  view: ReceivablesReportingTableViewParams,
): void {
  if (view.searchQuery.trim()) params.set("q", view.searchQuery.trim());
  if (view.sectionFilter) params.set("section", view.sectionFilter);
  if (view.sortCol !== DEFAULT_SORT_COL) params.set("sort", view.sortCol);
  if (view.sortOrder !== DEFAULT_SORT_ORDER) params.set("order", view.sortOrder);
  params.set("cols", view.visibleColumns.join(","));
}

export function buildReceivablesReportingExportHref(
  view: ReceivablesReportingTableViewParams,
): string {
  const params = new URLSearchParams();
  appendReceivablesReportingTableViewParams(params, view);
  const qs = params.toString();
  return `${Routes.finance.receivablesReporting}/export.csv${qs ? `?${qs}` : ""}`;
}

export function receivablesReportingFiltersActive(clientFilters?: {
  sectionKey?: string;
}): boolean {
  return Boolean(clientFilters?.sectionKey);
}

export function filterReceivablesReportingRows(
  rows: readonly ReceivablesReportingTableRow[],
  searchQuery: string,
  sectionKey?: ReceivablesReportingSectionKey | "",
): ReceivablesReportingTableRow[] {
  const q = searchQuery.trim().toLowerCase();
  return rows.filter((row) => {
    if (sectionKey && row.sectionKey !== sectionKey) return false;
    if (!q) return true;
    return row.searchText.toLowerCase().includes(q);
  });
}

function amountSortKey(amount: ReceivablesReportingAmount): number {
  if (amount.kind === "empty") return -1;
  if (amount.kind === "minor") return amount.minor;
  const unified = amount.aggregate.unifiedSumMinor;
  if (unified != null) return unified;
  return amount.aggregate.byCurrency.reduce((sum, slice) => sum + slice.sumMinor, 0);
}

export function sortReceivablesReportingRows(
  rows: readonly ReceivablesReportingTableRow[],
  sortCol: ReceivablesReportingSortColumn,
  sortOrder: TableSortOrder,
): ReceivablesReportingTableRow[] {
  const mul = sortOrder === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    switch (sortCol) {
      case "section":
        return mul * defaultReceivablesReportingSectionOrder(a, b);
      case "metric":
        return (
          mul * a.metricLabel.localeCompare(b.metricLabel, undefined, { sensitivity: "base" })
        );
      case "count":
        return mul * ((a.count ?? -1) - (b.count ?? -1));
      case "amount":
        return mul * (amountSortKey(a.amount) - amountSortKey(b.amount));
      case "drill":
        return (
          mul *
          (a.drillLabel ?? "").localeCompare(b.drillLabel ?? "", undefined, {
            sensitivity: "base",
          })
        );
      default:
        return 0;
    }
  });
}

export function shouldGroupReceivablesReportingSections(
  sortCol: ReceivablesReportingSortColumn,
  sortOrder: TableSortOrder,
  sectionKey?: ReceivablesReportingSectionKey | "",
): boolean {
  return sortCol === "section" && sortOrder === "asc" && !sectionKey;
}

export function flattenReceivablesReportingSectionCells(
  rows: readonly ReceivablesReportingTableRow[],
): ReceivablesReportingBrowseRow[] {
  return rows.map((row) => ({ ...row, showSectionCell: true, sectionRowSpan: 1 }));
}

export function resolveReceivablesReportingDisplayRows(
  allRows: readonly ReceivablesReportingTableRow[],
  view: Pick<
    ReceivablesReportingTableViewParams,
    "searchQuery" | "sectionFilter" | "sortCol" | "sortOrder"
  >,
): ReceivablesReportingBrowseRow[] {
  const filtered = filterReceivablesReportingRows(
    allRows,
    view.searchQuery,
    view.sectionFilter || undefined,
  );
  const sorted = sortReceivablesReportingRows(filtered, view.sortCol, view.sortOrder);
  if (
    shouldGroupReceivablesReportingSections(
      view.sortCol,
      view.sortOrder,
      view.sectionFilter || undefined,
    )
  ) {
    return annotateReceivablesReportingSectionSpans(sorted);
  }
  return flattenReceivablesReportingSectionCells(sorted);
}
