"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { WorkflowRunsBrowseColumnId } from "@/app/(main)/settings/integrations/automations/WorkflowRunsBrowseTable";

const COL_WIDTHS = {
  workflow: 200,
  event: 140,
  status: 108,
  started: 160,
  duration: 96,
  error: 220,
  actions: 108,
} as const;

const COL_MIN_WIDTHS = {
  workflow: 140,
  event: 100,
  status: 88,
  started: 120,
  duration: 80,
  error: 140,
  actions: 96,
} as const;

export function useWorkflowRunsBrowseLayout() {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "workflow" as WorkflowRunsBrowseColumnId,
            defaultWidth: COL_WIDTHS.workflow,
            minWidth: COL_MIN_WIDTHS.workflow,
            hideable: false,
            label: t("automations.runs.table.workflow"),
          },
          {
            id: "event" as WorkflowRunsBrowseColumnId,
            defaultWidth: COL_WIDTHS.event,
            minWidth: COL_MIN_WIDTHS.event,
            label: t("automations.runs.table.event"),
          },
          {
            id: "status" as WorkflowRunsBrowseColumnId,
            defaultWidth: COL_WIDTHS.status,
            minWidth: COL_MIN_WIDTHS.status,
            label: t("automations.runs.table.status"),
          },
          {
            id: "started" as WorkflowRunsBrowseColumnId,
            defaultWidth: COL_WIDTHS.started,
            minWidth: COL_MIN_WIDTHS.started,
            label: t("automations.runs.table.started"),
          },
          {
            id: "duration" as WorkflowRunsBrowseColumnId,
            defaultWidth: COL_WIDTHS.duration,
            minWidth: COL_MIN_WIDTHS.duration,
            label: t("automations.runs.table.duration"),
          },
          {
            id: "error" as WorkflowRunsBrowseColumnId,
            defaultWidth: COL_WIDTHS.error,
            minWidth: COL_MIN_WIDTHS.error,
            label: t("automations.runs.table.error"),
          },
          {
            id: "actions" as WorkflowRunsBrowseColumnId,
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
    storageKey: "easy-erp:automations-workflow-runs-v1",
    columns,
  });
}
