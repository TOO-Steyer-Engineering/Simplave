"use client";

import { useMemo } from "react";
import {
  PROJECT_STATUS_REPORT_COL_MIN_WIDTHS,
  PROJECT_STATUS_REPORT_COL_WIDTHS,
} from "@/lib/projects/project-reports-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export type ProjectStatusReportColumnId = keyof typeof PROJECT_STATUS_REPORT_COL_WIDTHS;

export function useProjectStatusReportLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "code" as ProjectStatusReportColumnId,
        defaultWidth: PROJECT_STATUS_REPORT_COL_WIDTHS.code,
        minWidth: PROJECT_STATUS_REPORT_COL_MIN_WIDTHS.code,
        label: t("common.id"),
      },
      {
        id: "name" as ProjectStatusReportColumnId,
        defaultWidth: PROJECT_STATUS_REPORT_COL_WIDTHS.name,
        minWidth: PROJECT_STATUS_REPORT_COL_MIN_WIDTHS.name,
        hideable: false,
        label: t("projects.reports.status.project"),
      },
      {
        id: "status" as ProjectStatusReportColumnId,
        defaultWidth: PROJECT_STATUS_REPORT_COL_WIDTHS.status,
        minWidth: PROJECT_STATUS_REPORT_COL_MIN_WIDTHS.status,
        label: t("common.status"),
      },
      {
        id: "lastReport" as ProjectStatusReportColumnId,
        defaultWidth: PROJECT_STATUS_REPORT_COL_WIDTHS.lastReport,
        minWidth: PROJECT_STATUS_REPORT_COL_MIN_WIDTHS.lastReport,
        label: t("projects.reports.status.lastReport"),
      },
      {
        id: "lastStatus" as ProjectStatusReportColumnId,
        defaultWidth: PROJECT_STATUS_REPORT_COL_WIDTHS.lastStatus,
        minWidth: PROJECT_STATUS_REPORT_COL_MIN_WIDTHS.lastStatus,
        label: t("projects.reports.status.lastStatus"),
      },
      {
        id: "note" as ProjectStatusReportColumnId,
        defaultWidth: PROJECT_STATUS_REPORT_COL_WIDTHS.note,
        minWidth: PROJECT_STATUS_REPORT_COL_MIN_WIDTHS.note,
        label: t("projects.reports.status.note"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:project-status-report-v2",
    columns,
  });
}
