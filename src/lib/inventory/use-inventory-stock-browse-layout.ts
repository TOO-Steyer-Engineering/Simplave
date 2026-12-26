"use client";

import { useMemo } from "react";
import {
  INVENTORY_STOCK_BROWSE_COL_MIN_WIDTHS,
  INVENTORY_STOCK_BROWSE_COL_WIDTHS,
  type InventoryStockBrowseColumnId,
} from "@/lib/inventory/inventory-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useInventoryStockBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "articleNumber" as InventoryStockBrowseColumnId,
        defaultWidth: INVENTORY_STOCK_BROWSE_COL_WIDTHS.articleNumber,
        minWidth: INVENTORY_STOCK_BROWSE_COL_MIN_WIDTHS.articleNumber,
        hideable: false,
        label: t("inventory.colArticleNumber"),
      },
      {
        id: "articleName" as InventoryStockBrowseColumnId,
        defaultWidth: INVENTORY_STOCK_BROWSE_COL_WIDTHS.articleName,
        minWidth: INVENTORY_STOCK_BROWSE_COL_MIN_WIDTHS.articleName,
        hideable: false,
        label: t("inventory.colName"),
      },
      {
        id: "warehouse" as InventoryStockBrowseColumnId,
        defaultWidth: INVENTORY_STOCK_BROWSE_COL_WIDTHS.warehouse,
        minWidth: INVENTORY_STOCK_BROWSE_COL_MIN_WIDTHS.warehouse,
        label: t("inventory.colWarehouse"),
      },
      {
        id: "onHand" as InventoryStockBrowseColumnId,
        defaultWidth: INVENTORY_STOCK_BROWSE_COL_WIDTHS.onHand,
        minWidth: INVENTORY_STOCK_BROWSE_COL_MIN_WIDTHS.onHand,
        label: t("inventory.colOnHand"),
      },
      {
        id: "reserved" as InventoryStockBrowseColumnId,
        defaultWidth: INVENTORY_STOCK_BROWSE_COL_WIDTHS.reserved,
        minWidth: INVENTORY_STOCK_BROWSE_COL_MIN_WIDTHS.reserved,
        label: t("inventory.colReserved"),
      },
      {
        id: "available" as InventoryStockBrowseColumnId,
        defaultWidth: INVENTORY_STOCK_BROWSE_COL_WIDTHS.available,
        minWidth: INVENTORY_STOCK_BROWSE_COL_MIN_WIDTHS.available,
        label: t("inventory.colAvailable"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:inventory-stock-browse-v1",
    columns,
  });
}

export type { InventoryStockBrowseColumnId };
