"use client";

import { useMemo } from "react";
import {
  FINANCE_SITES_LIST_COL_MIN_WIDTHS,
  FINANCE_SITES_LIST_COL_WIDTHS,
} from "@/lib/finance/finance-sites-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export type FinanceSitesBrowseColumnId = "code" | "name" | "location" | "actions";

export function useFinanceSitesListLayout(
  storageKey: string,
  t: (key: string) => string,
  canConfigure: boolean,
) {
  const columns = useMemo(() => {
    const cols: {
      id: FinanceSitesBrowseColumnId;
      defaultWidth: number;
      minWidth?: number;
      hideable?: boolean;
      label?: string;
    }[] = [
      {
        id: "code",
        defaultWidth: FINANCE_SITES_LIST_COL_WIDTHS.code,
        minWidth: FINANCE_SITES_LIST_COL_MIN_WIDTHS.code,
        label: t("settings.financeSites.code"),
      },
      {
        id: "name",
        defaultWidth: FINANCE_SITES_LIST_COL_WIDTHS.name,
        minWidth: FINANCE_SITES_LIST_COL_MIN_WIDTHS.name,
        hideable: false,
      },
      {
        id: "location",
        defaultWidth: FINANCE_SITES_LIST_COL_WIDTHS.location,
        minWidth: FINANCE_SITES_LIST_COL_MIN_WIDTHS.location,
        label: t("settings.financeSites.mappedLocation"),
      },
    ];
    if (canConfigure) {
      cols.push({
        id: "actions",
        defaultWidth: FINANCE_SITES_LIST_COL_WIDTHS.actions,
        minWidth: FINANCE_SITES_LIST_COL_MIN_WIDTHS.actions,
        hideable: false,
      });
    }
    return cols.map((col) => ({ ...col }));
  }, [t, canConfigure]);

  return useListBrowseTableLayout({ storageKey, columns });
}
