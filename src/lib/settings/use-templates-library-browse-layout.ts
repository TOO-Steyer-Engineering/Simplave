"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { TemplatesLibraryBrowseColumnId } from "@/components/settings/templates/TemplatesLibraryBrowseTable";

const COL_WIDTHS = {
  name: 200,
  docType: 140,
  mode: 120,
  status: 100,
  activeVersion: 108,
  updatedAt: 108,
  actions: 148,
} as const;

const COL_MIN_WIDTHS = {
  name: 140,
  docType: 96,
  mode: 88,
  status: 88,
  activeVersion: 88,
  updatedAt: 96,
  actions: 120,
} as const;

export function useTemplatesLibraryBrowseLayout() {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "name" as TemplatesLibraryBrowseColumnId,
            defaultWidth: COL_WIDTHS.name,
            minWidth: COL_MIN_WIDTHS.name,
            hideable: false,
            label: t("templates.library.table.name"),
          },
          {
            id: "docType" as TemplatesLibraryBrowseColumnId,
            defaultWidth: COL_WIDTHS.docType,
            minWidth: COL_MIN_WIDTHS.docType,
            label: t("templates.library.table.docType"),
          },
          {
            id: "mode" as TemplatesLibraryBrowseColumnId,
            defaultWidth: COL_WIDTHS.mode,
            minWidth: COL_MIN_WIDTHS.mode,
            label: t("templates.library.table.mode"),
          },
          {
            id: "status" as TemplatesLibraryBrowseColumnId,
            defaultWidth: COL_WIDTHS.status,
            minWidth: COL_MIN_WIDTHS.status,
            label: t("templates.library.table.status"),
          },
          {
            id: "activeVersion" as TemplatesLibraryBrowseColumnId,
            defaultWidth: COL_WIDTHS.activeVersion,
            minWidth: COL_MIN_WIDTHS.activeVersion,
            label: t("templates.library.table.activeVersion"),
          },
          {
            id: "updatedAt" as TemplatesLibraryBrowseColumnId,
            defaultWidth: COL_WIDTHS.updatedAt,
            minWidth: COL_MIN_WIDTHS.updatedAt,
            label: t("templates.library.table.updatedAt"),
          },
          {
            id: "actions" as TemplatesLibraryBrowseColumnId,
            defaultWidth: COL_WIDTHS.actions,
            minWidth: COL_MIN_WIDTHS.actions,
            hideable: false,
            label: t("common.actions"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:templates-library-browse-v1",
    columns,
  });
}
