"use client";

import { useMemo } from "react";
import {
  BELEGSCAN_BROWSE_STORAGE_KEY,
  BELEGSCAN_COL_MIN_WIDTHS,
  BELEGSCAN_COL_WIDTHS,
  type BelegscanColumnId,
} from "@/lib/finance/belegscan-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useBelegscanBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () =>
      [
        {
          id: "preview" as BelegscanColumnId,
          defaultWidth: BELEGSCAN_COL_WIDTHS.preview,
          minWidth: BELEGSCAN_COL_MIN_WIDTHS.preview,
          hideable: false,
          label: "",
        },
        {
          id: "vendor" as BelegscanColumnId,
          defaultWidth: BELEGSCAN_COL_WIDTHS.vendor,
          minWidth: BELEGSCAN_COL_MIN_WIDTHS.vendor,
          hideable: false,
          label: t("finance.receiptScan.fields.vendor"),
        },
        {
          id: "date" as BelegscanColumnId,
          defaultWidth: BELEGSCAN_COL_WIDTHS.date,
          minWidth: BELEGSCAN_COL_MIN_WIDTHS.date,
          label: t("finance.receiptScan.fields.date"),
        },
        {
          id: "amount" as BelegscanColumnId,
          defaultWidth: BELEGSCAN_COL_WIDTHS.amount,
          minWidth: BELEGSCAN_COL_MIN_WIDTHS.amount,
          label: t("finance.receiptScan.fields.amount"),
        },
        {
          id: "status" as BelegscanColumnId,
          defaultWidth: BELEGSCAN_COL_WIDTHS.status,
          minWidth: BELEGSCAN_COL_MIN_WIDTHS.status,
          label: t("common.status"),
        },
        {
          id: "actions" as BelegscanColumnId,
          defaultWidth: BELEGSCAN_COL_WIDTHS.actions,
          minWidth: BELEGSCAN_COL_MIN_WIDTHS.actions,
          hideable: false,
          label: "",
        },
      ].map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: BELEGSCAN_BROWSE_STORAGE_KEY,
    columns,
  });
}

export type { BelegscanColumnId };
