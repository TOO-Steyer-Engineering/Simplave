"use client";

import { useMemo } from "react";
import {
  INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS,
  INVENTORY_ARTICLES_BROWSE_COL_WIDTHS,
  type InventoryArticlesBrowseColumnId,
} from "@/lib/inventory/inventory-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useInventoryArticlesBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "articleNumber" as InventoryArticlesBrowseColumnId,
        defaultWidth: INVENTORY_ARTICLES_BROWSE_COL_WIDTHS.articleNumber,
        minWidth: INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS.articleNumber,
        hideable: false,
        label: t("inventory.colArticleNumber"),
      },
      {
        id: "barcode" as InventoryArticlesBrowseColumnId,
        defaultWidth: INVENTORY_ARTICLES_BROWSE_COL_WIDTHS.barcode,
        minWidth: INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS.barcode,
        label: t("inventory.colBarcode"),
      },
      {
        id: "name" as InventoryArticlesBrowseColumnId,
        defaultWidth: INVENTORY_ARTICLES_BROWSE_COL_WIDTHS.name,
        minWidth: INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS.name,
        hideable: false,
        label: t("inventory.colName"),
      },
      {
        id: "category" as InventoryArticlesBrowseColumnId,
        defaultWidth: INVENTORY_ARTICLES_BROWSE_COL_WIDTHS.category,
        minWidth: INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS.category,
        label: t("inventory.colCategory"),
      },
      {
        id: "unit" as InventoryArticlesBrowseColumnId,
        defaultWidth: INVENTORY_ARTICLES_BROWSE_COL_WIDTHS.unit,
        minWidth: INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS.unit,
        label: t("inventory.colUnit"),
      },
      {
        id: "status" as InventoryArticlesBrowseColumnId,
        defaultWidth: INVENTORY_ARTICLES_BROWSE_COL_WIDTHS.status,
        minWidth: INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS.status,
        label: t("inventory.colStatus"),
      },
      {
        id: "minStock" as InventoryArticlesBrowseColumnId,
        defaultWidth: INVENTORY_ARTICLES_BROWSE_COL_WIDTHS.minStock,
        minWidth: INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS.minStock,
        label: t("inventory.colMinStock"),
      },
      {
        id: "actions" as InventoryArticlesBrowseColumnId,
        defaultWidth: INVENTORY_ARTICLES_BROWSE_COL_WIDTHS.actions,
        minWidth: INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS.actions,
        hideable: false,
        label: t("finance.planBudget.colActions"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:inventory-articles-browse-v1",
    columns,
  });
}

export type { InventoryArticlesBrowseColumnId };
