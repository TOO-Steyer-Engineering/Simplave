"use client";

import { useMemo } from "react";
import {
  RVL_BROWSE_COL_MIN_WIDTHS,
  RVL_BROWSE_COL_WIDTHS,
  type RvlPhase2BrowseColumnId,
} from "@/lib/finance/rvl-phase-2-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useRvlPhase2BrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "section" as RvlPhase2BrowseColumnId,
        defaultWidth: RVL_BROWSE_COL_WIDTHS.section,
        minWidth: RVL_BROWSE_COL_MIN_WIDTHS.section,
        hideable: false,
        label: t("finance.receivablesVsLiabilitiesPhase2.colSection"),
      },
      {
        id: "metric" as RvlPhase2BrowseColumnId,
        defaultWidth: RVL_BROWSE_COL_WIDTHS.metric,
        minWidth: RVL_BROWSE_COL_MIN_WIDTHS.metric,
        hideable: false,
        label: t("finance.receivablesVsLiabilitiesPhase2.colMetric"),
      },
      {
        id: "receivables" as RvlPhase2BrowseColumnId,
        defaultWidth: RVL_BROWSE_COL_WIDTHS.receivables,
        minWidth: RVL_BROWSE_COL_MIN_WIDTHS.receivables,
        hideable: false,
        label: t("finance.receivablesVsLiabilitiesPhase2.colReceivables"),
      },
      {
        id: "liabilities" as RvlPhase2BrowseColumnId,
        defaultWidth: RVL_BROWSE_COL_WIDTHS.liabilities,
        minWidth: RVL_BROWSE_COL_MIN_WIDTHS.liabilities,
        hideable: false,
        label: t("finance.receivablesVsLiabilitiesPhase2.colLiabilities"),
      },
      {
        id: "count" as RvlPhase2BrowseColumnId,
        defaultWidth: RVL_BROWSE_COL_WIDTHS.count,
        minWidth: RVL_BROWSE_COL_MIN_WIDTHS.count,
        label: t("finance.receivablesVsLiabilitiesPhase2.colCount"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:finance-rvl-phase-2-browse-v1",
    columns,
  });
}

export type { RvlPhase2BrowseColumnId };
