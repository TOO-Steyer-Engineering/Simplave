"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { AccessBrowseColumnId } from "@/app/(main)/settings/access/AccessBrowseTable";

const COL_WIDTHS = {
  module: 220,
  read: 200,
  write: 200,
  manage: 200,
} as const;

const COL_MIN_WIDTHS = {
  module: 120,
  read: 160,
  write: 160,
  manage: 160,
} as const;

export function useAccessBrowseLayout() {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "module" as AccessBrowseColumnId,
            defaultWidth: COL_WIDTHS.module,
            minWidth: COL_MIN_WIDTHS.module,
            hideable: false,
            label: t("settings.access.matrix.module"),
          },
          {
            id: "read" as AccessBrowseColumnId,
            defaultWidth: COL_WIDTHS.read,
            minWidth: COL_MIN_WIDTHS.read,
            hideable: false,
            label: t("settings.access.matrix.read"),
          },
          {
            id: "write" as AccessBrowseColumnId,
            defaultWidth: COL_WIDTHS.write,
            minWidth: COL_MIN_WIDTHS.write,
            hideable: false,
            label: t("settings.access.matrix.write"),
          },
          {
            id: "manage" as AccessBrowseColumnId,
            defaultWidth: COL_WIDTHS.manage,
            minWidth: COL_MIN_WIDTHS.manage,
            hideable: false,
            label: t("settings.access.matrix.manage"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:settings-access-matrix-v1",
    columns,
  });
}
