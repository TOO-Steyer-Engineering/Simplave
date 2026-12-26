"use client";

import { useMemo } from "react";
import {
  FINANCE_CONTACT_LIST_COL_MIN_WIDTHS,
  FINANCE_CONTACT_LIST_COL_WIDTHS,
} from "@/lib/finance/finance-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export type FinanceContactBrowseColumnId =
  | "id"
  | "name"
  | "primary"
  | "partyType"
  | "channels"
  | "role"
  | "linkedCompany";

export function useFinanceContactListLayout(
  storageKey: string,
  t: (key: string) => string,
) {
  const columns = useMemo(
    () =>
      (
        [
          {
            id: "id" as FinanceContactBrowseColumnId,
            defaultWidth: FINANCE_CONTACT_LIST_COL_WIDTHS.id,
            minWidth: FINANCE_CONTACT_LIST_COL_MIN_WIDTHS.id,
            label: t("common.id"),
          },
          {
            id: "name" as FinanceContactBrowseColumnId,
            defaultWidth: FINANCE_CONTACT_LIST_COL_WIDTHS.name,
            minWidth: FINANCE_CONTACT_LIST_COL_MIN_WIDTHS.name,
            hideable: false,
          },
          {
            id: "primary" as FinanceContactBrowseColumnId,
            defaultWidth: FINANCE_CONTACT_LIST_COL_WIDTHS.primary,
            minWidth: FINANCE_CONTACT_LIST_COL_MIN_WIDTHS.primary,
            label: t("financeContacts.primaryBadge"),
          },
          {
            id: "partyType" as FinanceContactBrowseColumnId,
            defaultWidth: FINANCE_CONTACT_LIST_COL_WIDTHS.partyType,
            minWidth: FINANCE_CONTACT_LIST_COL_MIN_WIDTHS.partyType,
            label: t("financeContacts.partyType"),
          },
          {
            id: "channels" as FinanceContactBrowseColumnId,
            defaultWidth: FINANCE_CONTACT_LIST_COL_WIDTHS.channels,
            minWidth: FINANCE_CONTACT_LIST_COL_MIN_WIDTHS.channels,
            label: t("financeContacts.contactChannels"),
          },
          {
            id: "role" as FinanceContactBrowseColumnId,
            defaultWidth: FINANCE_CONTACT_LIST_COL_WIDTHS.role,
            minWidth: FINANCE_CONTACT_LIST_COL_MIN_WIDTHS.role,
            label: t("financeCustomers.contactRole"),
          },
          {
            id: "linkedCompany" as FinanceContactBrowseColumnId,
            defaultWidth: FINANCE_CONTACT_LIST_COL_WIDTHS.linkedCompany,
            minWidth: FINANCE_CONTACT_LIST_COL_MIN_WIDTHS.linkedCompany,
            label: t("financeContacts.linkedCompany"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey, columns });
}
