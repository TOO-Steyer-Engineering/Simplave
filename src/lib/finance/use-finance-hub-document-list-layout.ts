"use client";

import { useMemo } from "react";
import {
  FINANCE_HUB_DOCUMENT_LIST_COL_MIN_WIDTHS,
  FINANCE_HUB_DOCUMENT_LIST_COL_WIDTHS,
} from "@/lib/finance/finance-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export type FinanceHubDocumentBrowseColumnId =
  | "id"
  | "name"
  | "status"
  | "actions";

export function useFinanceHubDocumentListLayout(
  storageKey: string,
  t: (key: string) => string,
  extraColumnCount: number,
) {
  const columns = useMemo(() => {
    const cols: {
      id: string;
      defaultWidth: number;
      minWidth?: number;
      hideable?: boolean;
      label?: string;
    }[] = [
      {
        id: "id",
        defaultWidth: FINANCE_HUB_DOCUMENT_LIST_COL_WIDTHS.id,
        minWidth: FINANCE_HUB_DOCUMENT_LIST_COL_MIN_WIDTHS.id,
        label: t("common.id"),
      },
      {
        id: "name",
        defaultWidth: FINANCE_HUB_DOCUMENT_LIST_COL_WIDTHS.name,
        minWidth: FINANCE_HUB_DOCUMENT_LIST_COL_MIN_WIDTHS.name,
        hideable: false,
      },
    ];

    for (let i = 0; i < extraColumnCount; i++) {
      cols.push({
        id: `extra-${i}`,
        defaultWidth: FINANCE_HUB_DOCUMENT_LIST_COL_WIDTHS.meta,
        minWidth: FINANCE_HUB_DOCUMENT_LIST_COL_MIN_WIDTHS.meta,
        hideable: false,
      });
    }

    cols.push(
      {
        id: "status",
        defaultWidth: FINANCE_HUB_DOCUMENT_LIST_COL_WIDTHS.status,
        minWidth: FINANCE_HUB_DOCUMENT_LIST_COL_MIN_WIDTHS.status,
        label: t("common.status"),
      },
      {
        id: "actions",
        defaultWidth: FINANCE_HUB_DOCUMENT_LIST_COL_WIDTHS.actions,
        minWidth: FINANCE_HUB_DOCUMENT_LIST_COL_MIN_WIDTHS.actions,
        hideable: false,
      },
    );

    return cols.map((col) => ({ ...col }));
  }, [t, extraColumnCount]);

  return useListBrowseTableLayout({ storageKey, columns });
}
