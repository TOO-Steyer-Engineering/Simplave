"use client";

import { useMemo } from "react";
import {
  PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS,
  PROJECT_BROWSE_MIN_COLUMN_WIDTHS,
  type ProjectBrowseColumnId,
} from "@/components/projects/project-browse-columns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

const HR_PROJECTS_TABLE = "dashboard.personnel.hrCore.projects.table";
const HR_PROJECTS_FORM = "dashboard.personnel.hrCore.projects.form";

type Options = {
  storageKey?: string;
  includeLastViewed?: boolean;
};

export function useProjectsBrowseLayout(
  t: (key: string) => string,
  options: Options = {},
) {
  const { storageKey = "easy-erp:projects-browse-v7", includeLastViewed = false } = options;

  const columns = useMemo(() => {
    const cols: {
      id: ProjectBrowseColumnId;
      defaultWidth: number;
      minWidth?: number;
      hideable?: boolean;
      label?: string;
    }[] = [
      {
        id: "id",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.id,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.id,
        label: t("common.id"),
      },
      {
        id: "name",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.name,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.name,
        hideable: false,
        label: t("common.name"),
      },
      {
        id: "planStart",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.planStart,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.planStart,
        label: t(`${HR_PROJECTS_FORM}.startDateLabel`),
      },
      {
        id: "actualStart",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.actualStart,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.actualStart,
        label: t(`${HR_PROJECTS_TABLE}.actualStart`),
      },
      {
        id: "planEnd",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.planEnd,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.planEnd,
        label: t(`${HR_PROJECTS_FORM}.endDateLabel`),
      },
      {
        id: "actualEnd",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.actualEnd,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.actualEnd,
        label: t(`${HR_PROJECTS_TABLE}.actualEnd`),
      },
      {
        id: "timeline",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.timeline,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.timeline,
        label: t(`${HR_PROJECTS_TABLE}.period`),
      },
    ];

    if (includeLastViewed) {
      cols.push({
        id: "lastViewed",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.lastViewed,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.lastViewed,
        label: t("projects.recent.lastViewedAt"),
      });
    }

    cols.push(
      {
        id: "status",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.status,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.status,
        label: t("common.status"),
      },
      {
        id: "actions",
        defaultWidth: PROJECT_BROWSE_DEFAULT_COLUMN_WIDTHS.actions,
        minWidth: PROJECT_BROWSE_MIN_COLUMN_WIDTHS.actions,
        hideable: false,
        label: t("common.actions"),
      },
    );

    return cols.map((col) => ({ ...col }));
  }, [t, includeLastViewed]);

  return useListBrowseTableLayout({ storageKey, columns });
}

export type { ProjectBrowseColumnId };
