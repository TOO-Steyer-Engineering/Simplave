import type { FinanceBrowseSortOrder } from "@/lib/finance/finance-document-browse-filter-utils";
import type { FinanceColumnSortProps } from "@/components/finance/FinanceDocumentTableHeaders";

export function financeColumnSortProps(
  column: string,
  sort: string,
  order: FinanceBrowseSortOrder,
  setSort: (column: string, order: FinanceBrowseSortOrder) => void,
  clearSort: () => void,
): FinanceColumnSortProps {
  return {
    sortActive: sort === column,
    sortOrder: order === "desc" ? "desc" : "asc",
    onSortAsc: () => setSort(column, "asc"),
    onSortDesc: () => setSort(column, "desc"),
    onClearSort: clearSort,
  };
}
