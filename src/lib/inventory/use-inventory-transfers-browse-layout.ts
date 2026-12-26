"use client";

import { useMemo } from "react";
import {
  INVENTORY_TRANSFERS_BROWSE_COL_MIN_WIDTHS,
  INVENTORY_TRANSFERS_BROWSE_COL_WIDTHS,
  type InventoryTransfersBrowseColumnId,
} from "@/lib/inventory/inventory-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useInventoryTransfersBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "createdAt" as InventoryTransfersBrowseColumnId,
        defaultWidth: INVENTORY_TRANSFERS_BROWSE_COL_WIDTHS.createdAt,
        minWidth: INVENTORY_TRANSFERS_BROWSE_COL_MIN_WIDTHS.createdAt,
        label: t("inventory.colCreatedAt"),
      },
      {
        id: "article" as InventoryTransfersBrowseColumnId,
        defaultWidth: INVENTORY_TRANSFERS_BROWSE_COL_WIDTHS.article,
        minWidth: INVENTORY_TRANSFERS_BROWSE_COL_MIN_WIDTHS.article,
        hideable: false,
        label: t("inventory.colArticle"),
      },
      {
        id: "warehouse" as InventoryTransfersBrowseColumnId,
        defaultWidth: INVENTORY_TRANSFERS_BROWSE_COL_WIDTHS.warehouse,
        minWidth: INVENTORY_TRANSFERS_BROWSE_COL_MIN_WIDTHS.warehouse,
        label: t("inventory.colWarehouse"),
      },
      {
        id: "direction" as InventoryTransfersBrowseColumnId,
        defaultWidth: INVENTORY_TRANSFERS_BROWSE_COL_WIDTHS.direction,
        minWidth: INVENTORY_TRANSFERS_BROWSE_COL_MIN_WIDTHS.direction,
        label: t("inventory.colMovementType"),
      },
      {
        id: "quantity" as InventoryTransfersBrowseColumnId,
        defaultWidth: INVENTORY_TRANSFERS_BROWSE_COL_WIDTHS.quantity,
        minWidth: INVENTORY_TRANSFERS_BROWSE_COL_MIN_WIDTHS.quantity,
        label: t("inventory.colQuantity"),
      },
      {
        id: "notes" as InventoryTransfersBrowseColumnId,
        defaultWidth: INVENTORY_TRANSFERS_BROWSE_COL_WIDTHS.notes,
        minWidth: INVENTORY_TRANSFERS_BROWSE_COL_MIN_WIDTHS.notes,
        label: t("inventory.colNotes"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:inventory-transfers-browse-v1",
    columns,
  });
}

export type { InventoryTransfersBrowseColumnId };
