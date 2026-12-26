"use client";

import { useMemo } from "react";
import {
  INVENTORY_MOVEMENTS_BROWSE_COL_MIN_WIDTHS,
  INVENTORY_MOVEMENTS_BROWSE_COL_WIDTHS,
  type InventoryMovementsBrowseColumnId,
} from "@/lib/inventory/inventory-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useInventoryMovementsBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "createdAt" as InventoryMovementsBrowseColumnId,
        defaultWidth: INVENTORY_MOVEMENTS_BROWSE_COL_WIDTHS.createdAt,
        minWidth: INVENTORY_MOVEMENTS_BROWSE_COL_MIN_WIDTHS.createdAt,
        hideable: false,
        label: t("inventory.colCreatedAt"),
      },
      {
        id: "article" as InventoryMovementsBrowseColumnId,
        defaultWidth: INVENTORY_MOVEMENTS_BROWSE_COL_WIDTHS.article,
        minWidth: INVENTORY_MOVEMENTS_BROWSE_COL_MIN_WIDTHS.article,
        label: t("inventory.colArticle"),
      },
      {
        id: "warehouse" as InventoryMovementsBrowseColumnId,
        defaultWidth: INVENTORY_MOVEMENTS_BROWSE_COL_WIDTHS.warehouse,
        minWidth: INVENTORY_MOVEMENTS_BROWSE_COL_MIN_WIDTHS.warehouse,
        label: t("inventory.colWarehouse"),
      },
      {
        id: "type" as InventoryMovementsBrowseColumnId,
        defaultWidth: INVENTORY_MOVEMENTS_BROWSE_COL_WIDTHS.type,
        minWidth: INVENTORY_MOVEMENTS_BROWSE_COL_MIN_WIDTHS.type,
        label: t("inventory.colMovementType"),
      },
      {
        id: "quantity" as InventoryMovementsBrowseColumnId,
        defaultWidth: INVENTORY_MOVEMENTS_BROWSE_COL_WIDTHS.quantity,
        minWidth: INVENTORY_MOVEMENTS_BROWSE_COL_MIN_WIDTHS.quantity,
        label: t("inventory.colQuantity"),
      },
      {
        id: "notes" as InventoryMovementsBrowseColumnId,
        defaultWidth: INVENTORY_MOVEMENTS_BROWSE_COL_WIDTHS.notes,
        minWidth: INVENTORY_MOVEMENTS_BROWSE_COL_MIN_WIDTHS.notes,
        label: t("inventory.colNotes"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:inventory-movements-browse-v1",
    columns,
  });
}

export type { InventoryMovementsBrowseColumnId };
