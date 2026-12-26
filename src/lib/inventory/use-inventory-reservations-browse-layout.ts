"use client";

import { useMemo } from "react";
import {
  INVENTORY_RESERVATIONS_BROWSE_COL_MIN_WIDTHS,
  INVENTORY_RESERVATIONS_BROWSE_COL_WIDTHS,
  type InventoryReservationsBrowseColumnId,
} from "@/lib/inventory/inventory-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useInventoryReservationsBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "createdAt" as InventoryReservationsBrowseColumnId,
        defaultWidth: INVENTORY_RESERVATIONS_BROWSE_COL_WIDTHS.createdAt,
        minWidth: INVENTORY_RESERVATIONS_BROWSE_COL_MIN_WIDTHS.createdAt,
        hideable: false,
        label: t("inventory.colCreatedAt"),
      },
      {
        id: "article" as InventoryReservationsBrowseColumnId,
        defaultWidth: INVENTORY_RESERVATIONS_BROWSE_COL_WIDTHS.article,
        minWidth: INVENTORY_RESERVATIONS_BROWSE_COL_MIN_WIDTHS.article,
        label: t("inventory.colArticle"),
      },
      {
        id: "warehouse" as InventoryReservationsBrowseColumnId,
        defaultWidth: INVENTORY_RESERVATIONS_BROWSE_COL_WIDTHS.warehouse,
        minWidth: INVENTORY_RESERVATIONS_BROWSE_COL_MIN_WIDTHS.warehouse,
        label: t("inventory.colWarehouse"),
      },
      {
        id: "quantity" as InventoryReservationsBrowseColumnId,
        defaultWidth: INVENTORY_RESERVATIONS_BROWSE_COL_WIDTHS.quantity,
        minWidth: INVENTORY_RESERVATIONS_BROWSE_COL_MIN_WIDTHS.quantity,
        label: t("inventory.colQuantity"),
      },
      {
        id: "status" as InventoryReservationsBrowseColumnId,
        defaultWidth: INVENTORY_RESERVATIONS_BROWSE_COL_WIDTHS.status,
        minWidth: INVENTORY_RESERVATIONS_BROWSE_COL_MIN_WIDTHS.status,
        label: t("inventory.colStatus"),
      },
      {
        id: "actions" as InventoryReservationsBrowseColumnId,
        defaultWidth: INVENTORY_RESERVATIONS_BROWSE_COL_WIDTHS.actions,
        minWidth: INVENTORY_RESERVATIONS_BROWSE_COL_MIN_WIDTHS.actions,
        hideable: false,
        label: t("finance.planBudget.colActions"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:inventory-reservations-browse-v1",
    columns,
  });
}

export type { InventoryReservationsBrowseColumnId };
