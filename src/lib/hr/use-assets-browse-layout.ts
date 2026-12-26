"use client";

import { useMemo } from "react";
import {
  HR_ASSETS_BROWSE_COL_MIN_WIDTHS,
  HR_ASSETS_BROWSE_COL_WIDTHS,
  type HrAssetsBrowseColumnId,
} from "@/lib/hr/assets-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useAssetsBrowseLayout(
  t: (key: string) => string,
  options?: { storageKey?: string; selfService?: boolean },
) {
  const selfService = options?.selfService ?? false;
  const columns = useMemo(
    () => [
      {
        id: "assetNumber" as HrAssetsBrowseColumnId,
        defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.assetNumber,
        minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.assetNumber,
        hideable: false,
        label: t("dashboard.personnel.hrCore.assets.table.invNo"),
      },
      {
        id: "category" as HrAssetsBrowseColumnId,
        defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.category,
        minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.category,
        label: t("dashboard.personnel.hrCore.assets.table.category"),
      },
      {
        id: "name" as HrAssetsBrowseColumnId,
        defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.name,
        minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.name,
        hideable: false,
        label: t("dashboard.personnel.hrCore.assets.table.name"),
      },
      {
        id: "serialNumber" as HrAssetsBrowseColumnId,
        defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.serialNumber,
        minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.serialNumber,
        label: t("dashboard.personnel.hrCore.assets.table.serialNumber"),
      },
      {
        id: "status" as HrAssetsBrowseColumnId,
        defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.status,
        minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.status,
        label: t("dashboard.personnel.hrCore.assets.table.status"),
      },
      ...(selfService
        ? []
        : [
            {
              id: "assignedTo" as HrAssetsBrowseColumnId,
              defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.assignedTo,
              minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.assignedTo,
              label: t("hrAssets.colAssignedTo"),
            },
          ]),
      {
        id: "purchaseDate" as HrAssetsBrowseColumnId,
        defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.purchaseDate,
        minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.purchaseDate,
        label: t("dashboard.personnel.hrCore.assets.form.purchaseDate"),
      },
      {
        id: "warrantyUntil" as HrAssetsBrowseColumnId,
        defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.warrantyUntil,
        minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.warrantyUntil,
        label: t("dashboard.personnel.hrCore.assets.form.warrantyUntil"),
      },
      ...(selfService
        ? []
        : [
            {
              id: "purchasePrice" as HrAssetsBrowseColumnId,
              defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.purchasePrice,
              minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.purchasePrice,
              label: t("dashboard.personnel.hrCore.assets.table.purchasePrice"),
            },
          ]),
      ...(selfService
        ? []
        : [
            {
              id: "actions" as HrAssetsBrowseColumnId,
              defaultWidth: HR_ASSETS_BROWSE_COL_WIDTHS.actions,
              minWidth: HR_ASSETS_BROWSE_COL_MIN_WIDTHS.actions,
              hideable: false,
              label: t("finance.planBudget.colActions"),
            },
          ]),
    ],
    [t, selfService],
  );

  return useListBrowseTableLayout({
    storageKey: options?.storageKey ?? "easy-erp:hr-assets-browse-v1",
    columns,
  });
}

export type { HrAssetsBrowseColumnId };
