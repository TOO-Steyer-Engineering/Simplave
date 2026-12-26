"use client";

import { useMemo } from "react";
import {
  AP_BROWSE_COL_MIN_WIDTHS,
  AP_BROWSE_COL_WIDTHS,
  AP_BROWSE_STORAGE_KEY,
  type AccountsPayableBrowseColumnId,
} from "@/lib/finance/accounts-payable-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useAccountsPayableBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () =>
      [
        {
          id: "vendor" as AccountsPayableBrowseColumnId,
          defaultWidth: AP_BROWSE_COL_WIDTHS.vendor,
          minWidth: AP_BROWSE_COL_MIN_WIDTHS.vendor,
          hideable: false,
          label: t("financeAccountsPayable.vendor"),
        },
        {
          id: "invoiceNumber" as AccountsPayableBrowseColumnId,
          defaultWidth: AP_BROWSE_COL_WIDTHS.invoiceNumber,
          minWidth: AP_BROWSE_COL_MIN_WIDTHS.invoiceNumber,
          label: t("financeAccountsPayable.vendorInvoiceNumber"),
        },
        {
          id: "project" as AccountsPayableBrowseColumnId,
          defaultWidth: AP_BROWSE_COL_WIDTHS.project,
          minWidth: AP_BROWSE_COL_MIN_WIDTHS.project,
          label: t("financeAccountsPayable.projectAllocationLabel"),
        },
        {
          id: "dueDate" as AccountsPayableBrowseColumnId,
          defaultWidth: AP_BROWSE_COL_WIDTHS.dueDate,
          minWidth: AP_BROWSE_COL_MIN_WIDTHS.dueDate,
          label: t("financeAccountsPayable.dueDate"),
        },
        {
          id: "remaining" as AccountsPayableBrowseColumnId,
          defaultWidth: AP_BROWSE_COL_WIDTHS.remaining,
          minWidth: AP_BROWSE_COL_MIN_WIDTHS.remaining,
          hideable: false,
          label: t("financeAccountsPayable.remaining"),
        },
        {
          id: "status" as AccountsPayableBrowseColumnId,
          defaultWidth: AP_BROWSE_COL_WIDTHS.status,
          minWidth: AP_BROWSE_COL_MIN_WIDTHS.status,
          label: t("financeAccountsPayable.status"),
        },
        {
          id: "action" as AccountsPayableBrowseColumnId,
          defaultWidth: AP_BROWSE_COL_WIDTHS.action,
          minWidth: AP_BROWSE_COL_MIN_WIDTHS.action,
          label: t("common.actions"),
        },
      ].map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey: AP_BROWSE_STORAGE_KEY, columns });
}

export type { AccountsPayableBrowseColumnId };
