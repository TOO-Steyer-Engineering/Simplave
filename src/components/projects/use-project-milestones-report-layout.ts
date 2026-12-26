"use client";

import { useMemo } from "react";
import {
  PROJECT_MILESTONES_REPORT_COL_MIN_WIDTHS,
  PROJECT_MILESTONES_REPORT_COL_WIDTHS,
} from "@/lib/projects/project-reports-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export type ProjectMilestonesReportColumnId = keyof typeof PROJECT_MILESTONES_REPORT_COL_WIDTHS;

export function useProjectMilestonesReportLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "code" as ProjectMilestonesReportColumnId,
        defaultWidth: PROJECT_MILESTONES_REPORT_COL_WIDTHS.code,
        minWidth: PROJECT_MILESTONES_REPORT_COL_MIN_WIDTHS.code,
        label: t("common.id"),
      },
      {
        id: "name" as ProjectMilestonesReportColumnId,
        defaultWidth: PROJECT_MILESTONES_REPORT_COL_WIDTHS.name,
        minWidth: PROJECT_MILESTONES_REPORT_COL_MIN_WIDTHS.name,
        hideable: false,
        label: t("projects.reports.milestones.project"),
      },
      {
        id: "milestone" as ProjectMilestonesReportColumnId,
        defaultWidth: PROJECT_MILESTONES_REPORT_COL_WIDTHS.milestone,
        minWidth: PROJECT_MILESTONES_REPORT_COL_MIN_WIDTHS.milestone,
        label: t("projects.reports.milestones.milestone"),
      },
      {
        id: "due" as ProjectMilestonesReportColumnId,
        defaultWidth: PROJECT_MILESTONES_REPORT_COL_WIDTHS.due,
        minWidth: PROJECT_MILESTONES_REPORT_COL_MIN_WIDTHS.due,
        label: t("projects.reports.milestones.due"),
      },
      {
        id: "overdue" as ProjectMilestonesReportColumnId,
        defaultWidth: PROJECT_MILESTONES_REPORT_COL_WIDTHS.overdue,
        minWidth: PROJECT_MILESTONES_REPORT_COL_MIN_WIDTHS.overdue,
        label: t("projects.reports.milestones.overdue"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:project-milestones-report-v2",
    columns,
  });
}
