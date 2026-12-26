"use client";

import { useMemo } from "react";
import {
  ECF_BROWSE_COL_MIN_WIDTHS,
  ECF_BROWSE_COL_WIDTHS,
  type ExpectedCashFlowsBrowseColumnId,
} from "@/lib/finance/expected-cash-flows-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useExpectedCashFlowsBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "section" as ExpectedCashFlowsBrowseColumnId,
        defaultWidth: ECF_BROWSE_COL_WIDTHS.section,
        minWidth: ECF_BROWSE_COL_MIN_WIDTHS.section,
        hideable: false,
        label: t("finance.expectedCashFlows.colSection"),
      },
      {
        id: "tier" as ExpectedCashFlowsBrowseColumnId,
        defaultWidth: ECF_BROWSE_COL_WIDTHS.tier,
        minWidth: ECF_BROWSE_COL_MIN_WIDTHS.tier,
        label: t("finance.expectedCashFlows.colTier"),
      },
      {
        id: "metric" as ExpectedCashFlowsBrowseColumnId,
        defaultWidth: ECF_BROWSE_COL_WIDTHS.metric,
        minWidth: ECF_BROWSE_COL_MIN_WIDTHS.metric,
        hideable: false,
        label: t("finance.expectedCashFlows.colMetric"),
      },
      {
        id: "amount" as ExpectedCashFlowsBrowseColumnId,
        defaultWidth: ECF_BROWSE_COL_WIDTHS.amount,
        minWidth: ECF_BROWSE_COL_MIN_WIDTHS.amount,
        hideable: false,
        label: t("finance.expectedCashFlows.colAmount"),
      },
      {
        id: "count" as ExpectedCashFlowsBrowseColumnId,
        defaultWidth: ECF_BROWSE_COL_WIDTHS.count,
        minWidth: ECF_BROWSE_COL_MIN_WIDTHS.count,
        label: t("finance.expectedCashFlows.colCount"),
      },
      {
        id: "drill" as ExpectedCashFlowsBrowseColumnId,
        defaultWidth: ECF_BROWSE_COL_WIDTHS.drill,
        minWidth: ECF_BROWSE_COL_MIN_WIDTHS.drill,
        label: t("finance.expectedCashFlows.colDrill"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:finance-expected-cash-flows-browse-v1",
    columns,
  });
}

export type { ExpectedCashFlowsBrowseColumnId };
