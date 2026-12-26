"use client";

import { useMemo } from "react";
import {
  OI_BROWSE_COL_MIN_WIDTHS,
  OI_BROWSE_COL_WIDTHS,
  type OpenItemsBrowseColumnId,
} from "@/lib/finance/open-items-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useOpenItemsBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "select" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.select,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.select,
        hideable: false,
        label: t("finance.openItems.colSelect"),
      },
      {
        id: "document" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.document,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.document,
        hideable: false,
        label: t("financeOpenItems.document"),
      },
      {
        id: "counterparty" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.counterparty,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.counterparty,
        hideable: false,
        label: t("financeOpenItems.counterparty"),
      },
      {
        id: "dueDate" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.dueDate,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.dueDate,
        label: t("financeOpenItems.dueDate"),
      },
      {
        id: "status" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.status,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.status,
        label: t("financeOpenItems.status"),
      },
      {
        id: "aging" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.aging,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.aging,
        label: t("financeOpenItems.aging"),
      },
      {
        id: "priority" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.priority,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.priority,
        label: t("financeOpenItems.priorityColumn"),
      },
      {
        id: "legacyDunning" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.legacyDunning,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.legacyDunning,
        label: t("financeOpenItems.legacyDunningColumn"),
      },
      {
        id: "openAmount" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.openAmount,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.openAmount,
        hideable: false,
        label: t("financeOpenItems.openAmount"),
      },
      {
        id: "action" as OpenItemsBrowseColumnId,
        defaultWidth: OI_BROWSE_COL_WIDTHS.action,
        minWidth: OI_BROWSE_COL_MIN_WIDTHS.action,
        label: t("financeOpenItems.action"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:finance-open-items-browse-v1",
    columns,
  });
}

export type { OpenItemsBrowseColumnId };
