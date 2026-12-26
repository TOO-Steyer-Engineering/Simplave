"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { EasyWorkflowsBrowseColumnId } from "@/app/(main)/settings/integrations/automations/EasyWorkflowsBrowseTable";

const COL_WIDTHS = {
  name: 220,
  trigger: 160,
  mode: 108,
  status: 108,
  lastRun: 200,
  actions: 220,
} as const;

const COL_MIN_WIDTHS = {
  name: 140,
  trigger: 120,
  mode: 88,
  status: 88,
  lastRun: 140,
  actions: 180,
} as const;

export function useEasyWorkflowsBrowseLayout() {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "name" as EasyWorkflowsBrowseColumnId,
            defaultWidth: COL_WIDTHS.name,
            minWidth: COL_MIN_WIDTHS.name,
            hideable: false,
            label: t("automations.easy.table.name"),
          },
          {
            id: "trigger" as EasyWorkflowsBrowseColumnId,
            defaultWidth: COL_WIDTHS.trigger,
            minWidth: COL_MIN_WIDTHS.trigger,
            label: t("automations.easy.table.trigger"),
          },
          {
            id: "mode" as EasyWorkflowsBrowseColumnId,
            defaultWidth: COL_WIDTHS.mode,
            minWidth: COL_MIN_WIDTHS.mode,
            label: t("automations.easy.table.mode"),
          },
          {
            id: "status" as EasyWorkflowsBrowseColumnId,
            defaultWidth: COL_WIDTHS.status,
            minWidth: COL_MIN_WIDTHS.status,
            label: t("automations.easy.table.status"),
          },
          {
            id: "lastRun" as EasyWorkflowsBrowseColumnId,
            defaultWidth: COL_WIDTHS.lastRun,
            minWidth: COL_MIN_WIDTHS.lastRun,
            label: t("automations.easy.table.lastRun"),
          },
          {
            id: "actions" as EasyWorkflowsBrowseColumnId,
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
    storageKey: "easy-erp:automations-easy-workflows-v1",
    columns,
  });
}
