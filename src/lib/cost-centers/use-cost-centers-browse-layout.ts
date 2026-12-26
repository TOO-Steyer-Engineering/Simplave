"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { CostCenterBrowseColumnId } from "@/components/company/CostCentersBrowseTable";

export const COST_CENTERS_LIST_COL_WIDTHS = {
  code: 100,
  name: 240,
  description: 200,
  status: 108,
  actions: 120,
} as const;

export const COST_CENTERS_LIST_COL_MIN_WIDTHS = {
  code: 72,
  name: 140,
  description: 120,
  status: 88,
  actions: 96,
} as const;

const STORAGE_KEY = "easy-erp:cost-centers-list";

export function useCostCentersBrowseLayout() {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "code" as CostCenterBrowseColumnId,
            defaultWidth: COST_CENTERS_LIST_COL_WIDTHS.code,
            minWidth: COST_CENTERS_LIST_COL_MIN_WIDTHS.code,
            label: t("org.code"),
          },
          {
            id: "name" as CostCenterBrowseColumnId,
            defaultWidth: COST_CENTERS_LIST_COL_WIDTHS.name,
            minWidth: COST_CENTERS_LIST_COL_MIN_WIDTHS.name,
            hideable: false,
            label: t("org.costCenters"),
          },
          {
            id: "description" as CostCenterBrowseColumnId,
            defaultWidth: COST_CENTERS_LIST_COL_WIDTHS.description,
            minWidth: COST_CENTERS_LIST_COL_MIN_WIDTHS.description,
            label: t("common.description"),
          },
          {
            id: "status" as CostCenterBrowseColumnId,
            defaultWidth: COST_CENTERS_LIST_COL_WIDTHS.status,
            minWidth: COST_CENTERS_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
          {
            id: "actions" as CostCenterBrowseColumnId,
            defaultWidth: COST_CENTERS_LIST_COL_WIDTHS.actions,
            minWidth: COST_CENTERS_LIST_COL_MIN_WIDTHS.actions,
            hideable: false,
            label: t("common.actions"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey: STORAGE_KEY, columns });
}
