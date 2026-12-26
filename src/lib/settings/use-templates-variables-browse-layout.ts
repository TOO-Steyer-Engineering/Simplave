"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { TemplatesVariablesBrowseColumnId } from "@/components/settings/templates/TemplatesVariablesBrowseTable";

const COL_WIDTHS = {
  key: 220,
  source: 140,
  description: 280,
  example: 160,
} as const;

const COL_MIN_WIDTHS = {
  key: 140,
  source: 96,
  description: 160,
  example: 120,
} as const;

export function useTemplatesVariablesBrowseLayout() {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "key" as TemplatesVariablesBrowseColumnId,
            defaultWidth: COL_WIDTHS.key,
            minWidth: COL_MIN_WIDTHS.key,
            hideable: false,
            label: t("templates.variables.key"),
          },
          {
            id: "source" as TemplatesVariablesBrowseColumnId,
            defaultWidth: COL_WIDTHS.source,
            minWidth: COL_MIN_WIDTHS.source,
            label: t("templates.variables.source"),
          },
          {
            id: "description" as TemplatesVariablesBrowseColumnId,
            defaultWidth: COL_WIDTHS.description,
            minWidth: COL_MIN_WIDTHS.description,
            label: t("common.description"),
          },
          {
            id: "example" as TemplatesVariablesBrowseColumnId,
            defaultWidth: COL_WIDTHS.example,
            minWidth: COL_MIN_WIDTHS.example,
            label: t("templates.variables.example"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:templates-variables-browse-v1",
    columns,
  });
}
