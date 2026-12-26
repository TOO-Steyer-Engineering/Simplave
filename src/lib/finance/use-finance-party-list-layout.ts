"use client";

import { useMemo } from "react";
import {
  FINANCE_PARTY_LIST_COL_MIN_WIDTHS,
  FINANCE_PARTY_LIST_COL_WIDTHS,
} from "@/lib/finance/finance-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export type FinancePartyBrowseColumnId =
  | "id"
  | "name"
  | "central"
  | "vatId"
  | "primaryContact"
  | "status";

export function useFinancePartyListLayout(
  storageKey: string,
  t: (key: string) => string,
) {
  const columns = useMemo(
    () =>
      (
        [
          {
            id: "id" as FinancePartyBrowseColumnId,
            defaultWidth: FINANCE_PARTY_LIST_COL_WIDTHS.id,
            minWidth: FINANCE_PARTY_LIST_COL_MIN_WIDTHS.id,
            label: t("common.id"),
          },
          {
            id: "name" as FinancePartyBrowseColumnId,
            defaultWidth: FINANCE_PARTY_LIST_COL_WIDTHS.name,
            minWidth: FINANCE_PARTY_LIST_COL_MIN_WIDTHS.name,
            hideable: false,
          },
          {
            id: "central" as FinancePartyBrowseColumnId,
            defaultWidth: FINANCE_PARTY_LIST_COL_WIDTHS.central,
            minWidth: FINANCE_PARTY_LIST_COL_MIN_WIDTHS.central,
            label: t("financeParty.central"),
          },
          {
            id: "vatId" as FinancePartyBrowseColumnId,
            defaultWidth: FINANCE_PARTY_LIST_COL_WIDTHS.vatId,
            minWidth: FINANCE_PARTY_LIST_COL_MIN_WIDTHS.vatId,
            label: t("financeCustomers.vatId"),
          },
          {
            id: "primaryContact" as FinancePartyBrowseColumnId,
            defaultWidth: FINANCE_PARTY_LIST_COL_WIDTHS.primaryContact,
            minWidth: FINANCE_PARTY_LIST_COL_MIN_WIDTHS.primaryContact,
            label: t("financeCustomers.primaryContact"),
          },
          {
            id: "status" as FinancePartyBrowseColumnId,
            defaultWidth: FINANCE_PARTY_LIST_COL_WIDTHS.status,
            minWidth: FINANCE_PARTY_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey, columns });
}
