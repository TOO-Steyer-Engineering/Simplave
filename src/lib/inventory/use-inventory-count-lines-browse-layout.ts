"use client";

import { useMemo } from "react";
import {
  INVENTORY_COUNT_LINES_BROWSE_COL_MIN_WIDTHS,
  INVENTORY_COUNT_LINES_BROWSE_COL_WIDTHS,
  type InventoryCountLinesBrowseColumnId,
} from "@/lib/inventory/inventory-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useInventoryCountLinesBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "article" as InventoryCountLinesBrowseColumnId,
        defaultWidth: INVENTORY_COUNT_LINES_BROWSE_COL_WIDTHS.article,
        minWidth: INVENTORY_COUNT_LINES_BROWSE_COL_MIN_WIDTHS.article,
        hideable: false,
        label: t("inventory.colArticle"),
      },
      {
        id: "expected" as InventoryCountLinesBrowseColumnId,
        defaultWidth: INVENTORY_COUNT_LINES_BROWSE_COL_WIDTHS.expected,
        minWidth: INVENTORY_COUNT_LINES_BROWSE_COL_MIN_WIDTHS.expected,
        label: t("inventory.expectedQty"),
      },
      {
        id: "counted" as InventoryCountLinesBrowseColumnId,
        defaultWidth: INVENTORY_COUNT_LINES_BROWSE_COL_WIDTHS.counted,
        minWidth: INVENTORY_COUNT_LINES_BROWSE_COL_MIN_WIDTHS.counted,
        label: t("inventory.countedQty"),
      },
      {
        id: "variance" as InventoryCountLinesBrowseColumnId,
        defaultWidth: INVENTORY_COUNT_LINES_BROWSE_COL_WIDTHS.variance,
        minWidth: INVENTORY_COUNT_LINES_BROWSE_COL_MIN_WIDTHS.variance,
        label: t("inventory.variance"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:inventory-count-lines-browse-v1",
    columns,
  });
}

export type { InventoryCountLinesBrowseColumnId };
