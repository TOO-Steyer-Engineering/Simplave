"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { LocationBrowseColumnId } from "@/components/company/LocationsBrowseTable";

export const LOCATIONS_LIST_COL_WIDTHS = {
  type: 120,
  name: 200,
  legalEntity: 180,
  city: 140,
  hq: 88,
  actions: 72,
} as const;

export const LOCATIONS_LIST_COL_MIN_WIDTHS = {
  type: 88,
  name: 120,
  legalEntity: 100,
  city: 80,
  hq: 64,
  actions: 64,
} as const;

const STORAGE_KEY = "easy-erp:company-locations-list";

export function useLocationsBrowseLayout() {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "type" as LocationBrowseColumnId,
            defaultWidth: LOCATIONS_LIST_COL_WIDTHS.type,
            minWidth: LOCATIONS_LIST_COL_MIN_WIDTHS.type,
            label: t("company.addressesAndLocations.table.type"),
          },
          {
            id: "name" as LocationBrowseColumnId,
            defaultWidth: LOCATIONS_LIST_COL_WIDTHS.name,
            minWidth: LOCATIONS_LIST_COL_MIN_WIDTHS.name,
            hideable: false,
            label: t("company.addressesAndLocations.table.name"),
          },
          {
            id: "legalEntity" as LocationBrowseColumnId,
            defaultWidth: LOCATIONS_LIST_COL_WIDTHS.legalEntity,
            minWidth: LOCATIONS_LIST_COL_MIN_WIDTHS.legalEntity,
            label: t("company.addressesAndLocations.table.legalEntity"),
          },
          {
            id: "city" as LocationBrowseColumnId,
            defaultWidth: LOCATIONS_LIST_COL_WIDTHS.city,
            minWidth: LOCATIONS_LIST_COL_MIN_WIDTHS.city,
            label: t("company.addressesAndLocations.table.city"),
          },
          {
            id: "hq" as LocationBrowseColumnId,
            defaultWidth: LOCATIONS_LIST_COL_WIDTHS.hq,
            minWidth: LOCATIONS_LIST_COL_MIN_WIDTHS.hq,
            label: t("company.addressesAndLocations.table.hq"),
          },
          {
            id: "actions" as LocationBrowseColumnId,
            defaultWidth: LOCATIONS_LIST_COL_WIDTHS.actions,
            minWidth: LOCATIONS_LIST_COL_MIN_WIDTHS.actions,
            hideable: false,
            label: t("common.actions"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey: STORAGE_KEY, columns });
}
