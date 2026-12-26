"use client";

import { useMemo } from "react";

import {
  type TenantTask,
  type TenantTaskAssigneeOption,
  type TenantTaskPriority,
  type TenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-types";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";

const PRIORITIES: TenantTaskPriority[] = ["low", "normal", "high"];

export type TaskContextActionsInput = {
  task: TenantTask;
  assigneeOptions: TenantTaskAssigneeOption[];
  statuses: readonly TenantTaskStatusCatalogRow[];
  canEdit: boolean;
  /** Ziel der verknüpften Entität, oder null wenn es keine gibt. */
  linkedHref: string | null;
  t: (key: string) => string;
  onOpen: () => void;
  onEdit: () => void;
  onStatus: (status: TenantTaskStatus) => void;
  onPriority: (priority: TenantTaskPriority) => void;
  onAssign: (assigneeUserId: string | null) => void;
  onOpenLinked: () => void;
};

export function buildTaskContextActions(input: TaskContextActionsInput): AppContextMenuAction[] {
  const { task, assigneeOptions, statuses, canEdit, linkedHref, t } = input;

  return [
    { id: "open", label: t("projects.list.open"), onSelect: input.onOpen },
    { id: "edit", label: t("common.edit"), onSelect: input.onEdit, hidden: !canEdit },
    {
      id: "status",
      label: t("contextMenu.task.statusGroup"),
      hidden: !canEdit,
      separatorBefore: true,
      children: statuses.map((row) => ({
        id: `status:${row.statusKey}`,
        label: row.label,
        checked: task.status === row.statusKey,
        disabled: task.status === row.statusKey,
        onSelect: () => input.onStatus(row.statusKey),
      })),
    },
    {
      id: "priority",
      label: t("contextMenu.task.priorityGroup"),
      hidden: !canEdit,
      children: PRIORITIES.map((priority) => ({
        id: `priority:${priority}`,
        label: t(`dashboard.tasks.priority.${priority}`),
        checked: task.priority === priority,
        disabled: task.priority === priority,
        onSelect: () => input.onPriority(priority),
      })),
    },
    {
      id: "assignee",
      label: t("contextMenu.task.assigneeGroup"),
      hidden: !canEdit,
      children: [
        ...assigneeOptions.map((option) => ({
          id: `assignee:${option.userId}`,
          label: option.displayName,
          checked: task.assigneeUserId === option.userId,
          disabled: task.assigneeUserId === option.userId,
          onSelect: () => input.onAssign(option.userId),
        })),
        {
          id: "assignee:none",
          label: t("dashboard.tasks.unassigned"),
          checked: !task.assigneeUserId,
          disabled: !task.assigneeUserId,
          onSelect: () => input.onAssign(null),
        },
      ],
    },
    {
      id: "linked",
      label: t("contextMenu.task.openLinked"),
      hidden: !linkedHref,
      separatorBefore: true,
      onSelect: input.onOpenLinked,
    },
  ];
}

export function useTaskCardContextActions(input: TaskContextActionsInput): AppContextMenuAction[] {
  // Einzeln destrukturiert statt `input` als Ganzes zu verwenden — sonst leitet
  // der React Compiler eine Abhängigkeit vom gesamten (bei jedem Render neu
  // gebauten) Objekt ab, die nicht zur expliziten Dep-Liste passt.
  const {
    task,
    assigneeOptions,
    statuses,
    canEdit,
    linkedHref,
    t,
    onOpen,
    onEdit,
    onStatus,
    onPriority,
    onAssign,
    onOpenLinked,
  } = input;

  return useMemo(
    () =>
      buildTaskContextActions({
        task,
        assigneeOptions,
        statuses,
        canEdit,
        linkedHref,
        t,
        onOpen,
        onEdit,
        onStatus,
        onPriority,
        onAssign,
        onOpenLinked,
      }),
    [
      task,
      assigneeOptions,
      statuses,
      canEdit,
      linkedHref,
      t,
      onOpen,
      onEdit,
      onStatus,
      onPriority,
      onAssign,
      onOpenLinked,
    ],
  );
}
