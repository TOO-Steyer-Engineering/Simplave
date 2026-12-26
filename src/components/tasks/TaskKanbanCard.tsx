"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { formatTaskLinkedDisplay, tenantTaskLinkedEntityHref } from "@/lib/tasks/tenant-task-links";
import { isOpaqueUserIdLabel } from "@/lib/tasks/assignee-display";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import {
  isActiveTenantTaskStatus,
  shortTaskId,
  type TenantTask,
  type TenantTaskAssigneeOption,
} from "@/lib/tasks/tenant-tasks-types";
import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";
import { taskPriorityBadgeVariant } from "@/lib/ui/status-badge-variants";
import { cn } from "@/lib/utils";

type Props = {
  task: TenantTask;
  assigneeOptions: TenantTaskAssigneeOption[];
  dragging?: boolean;
  onOpen?: () => void;
  /** Im Projektkontext aus: der Bezug ist auf jeder Karte derselbe. */
  showLink?: boolean;
  contextActions?: AppContextMenuAction[];
  statuses?: readonly TenantTaskStatusCatalogRow[];
};

/** Überfällig nur bei noch offenen Aufgaben — erledigte sollen nicht rot bleiben. */
function isOverdue(
  task: TenantTask,
  todayYmd: string,
  statuses?: readonly TenantTaskStatusCatalogRow[],
): boolean {
  if (!task.dueDate) return false;
  if (!isActiveTenantTaskStatus(task.status, statuses)) return false;
  return task.dueDate < todayYmd;
}

export function TaskKanbanCard({
  task,
  assigneeOptions,
  dragging = false,
  onOpen,
  showLink = true,
  contextActions,
  statuses,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();

  const assigneeName = task.assigneeUserId
    ? (() => {
        const name =
          assigneeOptions.find((o) => o.userId === task.assigneeUserId)?.displayName ?? "";
        if (!name || isOpaqueUserIdLabel(name, task.assigneeUserId)) {
          return t("dashboard.tasks.unnamedUser");
        }
        return name;
      })()
    : t("dashboard.tasks.unassigned");

  const linkedHref = tenantTaskLinkedEntityHref(task.linkedEntityType, task.linkedEntityId);
  const linkedLabel =
    task.linkedEntityType && task.linkedEntityLabel
      ? formatTaskLinkedDisplay(task.linkedEntityType, task.linkedEntityLabel, t) ??
        task.linkedEntityLabel
      : null;

  const todayYmd = new Date().toISOString().slice(0, 10);
  const overdue = isOverdue(task, todayYmd, statuses);

  return (
    <AppContextMenuSurface
      actions={contextActions}
      render={
        <div
          className={cn(
            "ui-stat-card space-y-2 p-3 text-sm transition-shadow",
            dragging && "shadow-lg ring-2 ring-primary/30",
            !dragging && "hover:border-[var(--shell-border-strong)]",
            onOpen && "cursor-pointer",
          )}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a, button")) return;
            onOpen?.();
          }}
        />
      }
    >
      <div className="flex items-start justify-between gap-2">
        <span className="line-clamp-2 min-w-0 font-medium">{task.title}</span>
        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
          {shortTaskId(task.id)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant={taskPriorityBadgeVariant(task.priority)} className="text-[10px]">
          {t(`dashboard.tasks.priority.${task.priority}`)}
        </Badge>
        {task.dueDate ? (
          <span
            className={cn(
              "text-[10px] tabular-nums",
              overdue ? "font-medium text-destructive" : "text-muted-foreground",
            )}
          >
            {fmt.date(task.dueDate)}
          </span>
        ) : null}
      </div>

      <div className="truncate text-xs text-muted-foreground">{assigneeName}</div>

      {showLink && linkedLabel ? (
        <div className="truncate text-xs" title={linkedLabel}>
          {linkedHref ? (
            <Link href={linkedHref} className="ui-link">
              {linkedLabel}
            </Link>
          ) : (
            <span className="text-muted-foreground">{linkedLabel}</span>
          )}
        </div>
      ) : null}
    </AppContextMenuSurface>
  );
}
