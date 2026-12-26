"use client";

import { useMemo } from "react";
import {
  RR_BROWSE_COL_MIN_WIDTHS,
  RR_BROWSE_COL_WIDTHS,
  type ReceivablesReportingBrowseColumnId,
} from "@/lib/finance/receivables-reporting-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useReceivablesReportingBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "section" as ReceivablesReportingBrowseColumnId,
        defaultWidth: RR_BROWSE_COL_WIDTHS.section,
        minWidth: RR_BROWSE_COL_MIN_WIDTHS.section,
        hideable: false,
        label: t("finance.receivablesReporting.colSection"),
      },
      {
        id: "metric" as ReceivablesReportingBrowseColumnId,
        defaultWidth: RR_BROWSE_COL_WIDTHS.metric,
        minWidth: RR_BROWSE_COL_MIN_WIDTHS.metric,
        hideable: false,
        label: t("finance.receivablesReporting.colMetric"),
      },
      {
        id: "count" as ReceivablesReportingBrowseColumnId,
        defaultWidth: RR_BROWSE_COL_WIDTHS.count,
        minWidth: RR_BROWSE_COL_MIN_WIDTHS.count,
        label: t("finance.receivablesReporting.colCount"),
      },
      {
        id: "amount" as ReceivablesReportingBrowseColumnId,
        defaultWidth: RR_BROWSE_COL_WIDTHS.amount,
        minWidth: RR_BROWSE_COL_MIN_WIDTHS.amount,
        hideable: false,
        label: t("finance.receivablesReporting.colAmount"),
      },
      {
        id: "drill" as ReceivablesReportingBrowseColumnId,
        defaultWidth: RR_BROWSE_COL_WIDTHS.drill,
        minWidth: RR_BROWSE_COL_MIN_WIDTHS.drill,
        label: t("finance.receivablesReporting.colDrill"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:finance-receivables-reporting-browse-v1",
    columns,
  });
}

export type { ReceivablesReportingBrowseColumnId };
