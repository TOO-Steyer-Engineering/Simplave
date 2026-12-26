"use client";

import { useMemo } from "react";
import { ProjectTimelineBarVisual } from "@/components/projects/ProjectTimelineBar";
import { ProjectTimelineScaleHeader } from "@/components/projects/ProjectTimelineScaleHeader";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { resolveProjectTimeline } from "@/lib/projects/project-timeline";
import {
  displayTaskStatusLabel,
  type TenantTaskStatusCatalogRow,
} from "@/lib/tasks/tenant-task-status-catalog";
import {
  taskTimelineRows,
  taskTimelineWindow,
  type TaskTimelineProjectDates,
} from "@/lib/tasks/tasks-timeline";
import { shortTaskId, type TenantTask } from "@/lib/tasks/tenant-tasks-types";
import { taskStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import {
  APP_TABLE_SHELL_SURFACE_CLASS,
  LIST_TABLE_HEADER_BG_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

type Props = {
  tasks: TenantTask[];
  statuses: readonly TenantTaskStatusCatalogRow[];
  project: TaskTimelineProjectDates;
  projectLabel: string;
  onOpen: (task: TenantTask) => void;
};

/** Feste Breite der Beschriftungsspalte — Balken aller Zeilen starten bündig. */
const LABEL_COL = "w-[min(260px,32vw)] shrink-0";

export function TasksTimelineView({ tasks, statuses, project, projectLabel, onOpen }: Props) {
  const t = useT();

  const rows = useMemo(() => taskTimelineRows(tasks, statuses), [tasks, statuses]);
  const axis = useMemo(
    () => taskTimelineWindow(project, rows, Date.now()),
    [project, rows],
  );

  const projectTimeline = useMemo(
    () =>
      axis
        ? resolveProjectTimeline({
            plannedStart: project.plannedStart,
            plannedEnd: project.plannedEnd,
            actualStart: project.actualStart,
            actualEnd: project.actualEnd,
            window: axis,
          })
        : null,
    [project, axis],
  );

  const taskTimelines = useMemo(
    () =>
      axis
        ? rows.map((row) => ({
            row,
            timeline: resolveProjectTimeline({
              plannedStart: row.plannedStart,
              plannedEnd: row.plannedEnd,
              actualEnd: row.actualEnd,
              window: axis,
            }),
          }))
        : [],
    [rows, axis],
  );

  const skipped = tasks.length - rows.length;

  if (!axis) {
    return (
      <div className={cn(APP_TABLE_SHELL_SURFACE_CLASS, "p-6")}>
        <p className="text-sm text-muted-foreground">{t("dashboard.tasks.timeline.empty")}</p>
      </div>
    );
  }

  return (
    <div className={cn(APP_TABLE_SHELL_SURFACE_CLASS, "flex min-h-0 flex-1 flex-col overflow-hidden")}>
      <div
        className={cn(
          "flex shrink-0 items-end gap-3 border-b border-[var(--shell-border-subtle)] px-3",
          LIST_TABLE_HEADER_BG_CLASS,
        )}
      >
        <div className={LABEL_COL} />
        <div className="min-w-0 flex-1">
          <ProjectTimelineScaleHeader months={axis.months} />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {projectTimeline ? (
          <div className="flex items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3 py-2.5">
            <div className={cn(LABEL_COL, "min-w-0")}>
              <p className="truncate text-sm font-semibold text-[var(--shell-text-primary)]">
                {projectLabel}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("dashboard.tasks.timeline.projectRow")}
              </p>
            </div>
            <div className="min-w-0 flex-1">
              <ProjectTimelineBarVisual
                timeline={projectTimeline}
                size="lg"
                interactive
                ariaLabel={projectLabel}
              />
            </div>
          </div>
        ) : null}

        {taskTimelines.map(({ row, timeline }) => (
          <div
            key={row.task.id}
            role="button"
            tabIndex={0}
            onClick={() => onOpen(row.task)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onOpen(row.task);
              }
            }}
            className="flex w-full cursor-pointer items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3 py-2 text-left last:border-b-0 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <div className={cn(LABEL_COL, "min-w-0")}>
              <p className="truncate text-sm">{row.task.title}</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-muted-foreground">
                  {shortTaskId(row.task.id)}
                </span>
                <Badge
                  variant={taskStatusBadgeVariant(row.task.status)}
                  className="max-w-full truncate text-[0.6rem]"
                >
                  {displayTaskStatusLabel(row.task.status, statuses, t)}
                </Badge>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              {timeline ? (
                <ProjectTimelineBarVisual timeline={timeline} ariaLabel={row.task.title} />
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {skipped > 0 ? (
        <p className="shrink-0 border-t border-[var(--shell-border-subtle)] px-3 py-2 text-xs text-muted-foreground">
          {t("dashboard.tasks.timeline.withoutDueDate", { count: skipped })}
        </p>
      ) : null}
    </div>
  );
}
