"use client";

import { useMemo } from "react";
import {
  PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS,
  PROJECT_MEMBERS_BROWSE_COL_WIDTHS,
  type ProjectMembersBrowseColumnId,
} from "@/lib/projects/project-members-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useProjectMembersBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "project" as ProjectMembersBrowseColumnId,
        defaultWidth: PROJECT_MEMBERS_BROWSE_COL_WIDTHS.project,
        minWidth: PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS.project,
        hideable: false,
        label: t("projects.members.colProject"),
      },
      {
        id: "employee" as ProjectMembersBrowseColumnId,
        defaultWidth: PROJECT_MEMBERS_BROWSE_COL_WIDTHS.employee,
        minWidth: PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS.employee,
        hideable: false,
        label: t("projects.members.colEmployee"),
      },
      {
        id: "employeeNumber" as ProjectMembersBrowseColumnId,
        defaultWidth: PROJECT_MEMBERS_BROWSE_COL_WIDTHS.employeeNumber,
        minWidth: PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS.employeeNumber,
        label: t("projects.members.colEmployeeNumber"),
      },
      {
        id: "role" as ProjectMembersBrowseColumnId,
        defaultWidth: PROJECT_MEMBERS_BROWSE_COL_WIDTHS.role,
        minWidth: PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS.role,
        label: t("projects.members.role.label"),
      },
      {
        id: "vendor" as ProjectMembersBrowseColumnId,
        defaultWidth: PROJECT_MEMBERS_BROWSE_COL_WIDTHS.vendor,
        minWidth: PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS.vendor,
        label: t("projects.members.colVendor"),
      },
      {
        id: "note" as ProjectMembersBrowseColumnId,
        defaultWidth: PROJECT_MEMBERS_BROWSE_COL_WIDTHS.note,
        minWidth: PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS.note,
        label: t("projects.members.note.label"),
      },
      {
        id: "updatedAt" as ProjectMembersBrowseColumnId,
        defaultWidth: PROJECT_MEMBERS_BROWSE_COL_WIDTHS.updatedAt,
        minWidth: PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS.updatedAt,
        label: t("projects.members.colUpdated"),
      },
      {
        id: "actions" as ProjectMembersBrowseColumnId,
        defaultWidth: PROJECT_MEMBERS_BROWSE_COL_WIDTHS.actions,
        minWidth: PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS.actions,
        hideable: false,
        label: t("projects.members.colActions"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:project-members-browse-v1",
    columns,
  });
}

export type { ProjectMembersBrowseColumnId };
