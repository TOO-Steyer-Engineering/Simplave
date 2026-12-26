"use client";

import { useMemo } from "react";
import {
  ML_BROWSE_COL_MIN_WIDTHS,
  ML_BROWSE_COL_WIDTHS,
  type ManagementLayerBrowseColumnId,
} from "@/lib/finance/management-layer-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useManagementLayerBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "group" as ManagementLayerBrowseColumnId,
        defaultWidth: ML_BROWSE_COL_WIDTHS.group,
        minWidth: ML_BROWSE_COL_MIN_WIDTHS.group,
        hideable: false,
        label: t("finance.managementLayerPhase2.colGroup"),
      },
      {
        id: "module" as ManagementLayerBrowseColumnId,
        defaultWidth: ML_BROWSE_COL_WIDTHS.module,
        minWidth: ML_BROWSE_COL_MIN_WIDTHS.module,
        hideable: false,
        label: t("finance.managementLayerPhase2.colModule"),
      },
      {
        id: "role" as ManagementLayerBrowseColumnId,
        defaultWidth: ML_BROWSE_COL_WIDTHS.role,
        minWidth: ML_BROWSE_COL_MIN_WIDTHS.role,
        label: t("finance.managementLayerPhase2.colRole"),
      },
      {
        id: "note" as ManagementLayerBrowseColumnId,
        defaultWidth: ML_BROWSE_COL_WIDTHS.note,
        minWidth: ML_BROWSE_COL_MIN_WIDTHS.note,
        label: t("finance.managementLayerPhase2.colNote"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:finance-management-layer-phase2-browse-v1",
    columns,
  });
}

export type { ManagementLayerBrowseColumnId };
