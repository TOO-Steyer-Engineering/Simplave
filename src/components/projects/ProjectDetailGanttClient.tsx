"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createProjectMilestone } from "@/app/(main)/dashboard/projects/[projectId]/milestone-actions";
import { ProjectTimelineBarVisual } from "@/components/projects/ProjectTimelineBar";
import { ProjectTimelineMilestoneMarkers } from "@/components/projects/ProjectTimelineMilestoneMarkers";
import { ProjectTimelineScaleHeader } from "@/components/projects/ProjectTimelineScaleHeader";
import { TaskViewDialog } from "@/components/tasks/TaskViewDialog";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useT } from "@/i18n/useT";
import type { PortfolioMilestone } from "@/app/(main)/dashboard/projects/portfolio/uebersicht/_lib/load-portfolio-timeline-data";
import { projectDetailGanttWindow } from "@/lib/projects/project-detail-gantt";
import { resolveProjectTimeline } from "@/lib/projects/project-timeline";
import {
  displayTaskStatusLabel,
  type TenantTaskStatusCatalogRow,
} from "@/lib/tasks/tenant-task-status-catalog";
import {
  taskTimelineRows,
  type TaskTimelineProjectDates,
} from "@/lib/tasks/tasks-timeline";
import {
  shortTaskId,
  type TenantTask,
  type TenantTaskAssigneeOption,
  type TenantTaskFormInitial,
} from "@/lib/tasks/tenant-tasks-types";
import { appToast } from "@/lib/ui/app-toast";
import {
  formDialogControlClass,
  formDialogFieldLabelClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogGridClass,
} from "@/lib/ui/dialog-form-patterns";
import { taskStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { formatWorkLineLabel, workLinesSelectableForMilestone } from "@/lib/projects/project-work-lines";
import { Checkbox } from "@/components/ui/checkbox";
import {
  APP_TABLE_SHELL_INSET_CLASS,
  LIST_TABLE_HEADER_BG_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

/** Feste Breite der Beschriftungsspalte — Balken aller Zeilen starten bündig. */
const LABEL_COL = "w-[min(260px,32vw)] shrink-0";

export type ProjectWorkLineOption = {
  id: string;
  position: number;
  title: string;
  is_visible_to_crew: boolean;
  milestone_id: string | null;
};

type Props = {
  projectId: string;
  projectLabel: string;
  project: TaskTimelineProjectDates;
  milestones: PortfolioMilestone[];
  tasks: TenantTask[];
  statuses: readonly TenantTaskStatusCatalogRow[];
  taskViewById: Record<string, TenantTaskFormInitial>;
  assigneeOptions: TenantTaskAssigneeOption[];
  currentUserId: string;
  canWrite: boolean;
  canManage: boolean;
  workLines: ProjectWorkLineOption[];
};

export function ProjectDetailGanttClient({
  projectId,
  projectLabel,
  project,
  milestones,
  tasks,
  statuses,
  taskViewById,
  assigneeOptions,
  currentUserId,
  canWrite,
  canManage,
  workLines,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [peekId, setPeekId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [selectedWorkLineIds, setSelectedWorkLineIds] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  const selectableWorkLines = useMemo(
    () => workLinesSelectableForMilestone(workLines, { canManage }),
    [workLines, canManage],
  );

  const rows = useMemo(() => taskTimelineRows(tasks, statuses), [tasks, statuses]);
  const axis = useMemo(
    () => projectDetailGanttWindow(project, milestones, rows, Date.now()),
    [project, milestones, rows],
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
  const createActions = canWrite
    ? [
        {
          id: "new-milestone",
          label: t("projectPlan.detailGantt.createMilestone"),
          onSelect: () => {
            setTitle("");
            setDueDate("");
            setSelectedWorkLineIds([]);
            setCreateOpen(true);
          },
        },
      ]
    : [];

  function submitCreate() {
    startTransition(async () => {
      const result = await createProjectMilestone({
        projectId,
        title,
        dueDate,
        workLineIds: selectedWorkLineIds,
      });
      if (!result.ok) {
        if (result.error === "TITLE_REQUIRED") {
          appToast.error(t("projectPlan.detailGantt.titleRequired"));
        } else if (result.error === "DUE_REQUIRED" || result.error === "INVALID_DATE") {
          appToast.error(t("projectPlan.detailGantt.dueRequired"));
        } else {
          appToast.error(t("projectPlan.detailGantt.createFailed"));
        }
        return;
      }
      appToast.success(t("projectPlan.detailGantt.created"));
      setCreateOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="-mx-4 -mb-4 flex min-h-0 flex-1 flex-col">
      <AppContextMenuSurface
        actions={createActions}
        render={
          <div
            className={cn(
              APP_TABLE_SHELL_INSET_CLASS,
              "flex min-h-0 flex-1 flex-col overflow-hidden",
            )}
          />
        }
      >
        {!axis ? (
          <p className="p-6 text-sm text-muted-foreground">{t("projectPlan.detailGantt.empty")}</p>
        ) : (
          <>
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
              <div className="flex items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3 py-2.5">
                <div className={cn(LABEL_COL, "min-w-0")}>
                  <p className="truncate text-sm font-semibold text-[var(--shell-text-primary)]">
                    {projectLabel}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("dashboard.tasks.timeline.projectRow")}
                    {milestones.length > 0
                      ? ` · ${t("projectPlan.detailGantt.milestoneCount", { count: milestones.length })}`
                      : ""}
                  </p>
                  {canWrite ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-new-milestone-button
                      className="mt-1.5 h-7 rounded-[2px] px-2 text-xs"
                      onClick={() => {
                        setTitle("");
                        setDueDate("");
                        setSelectedWorkLineIds([]);
                        setCreateOpen(true);
                      }}
                    >
                      {t("projectPlan.detailGantt.createMilestone")}
                    </Button>
                  ) : null}
                </div>
                <div className="relative min-w-0 flex-1 py-1">
                  {projectTimeline ? (
                    <ProjectTimelineBarVisual
                      timeline={projectTimeline}
                      size="lg"
                      interactive
                      ariaLabel={projectLabel}
                    />
                  ) : (
                    <div className="h-8" aria-hidden />
                  )}
                  <ProjectTimelineMilestoneMarkers milestones={milestones} axis={axis} />
                </div>
              </div>

              {taskTimelines.map(({ row, timeline }) => (
                <div
                  key={row.task.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setPeekId(row.task.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setPeekId(row.task.id);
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
          </>
        )}
      </AppContextMenuSurface>

      <CreateSideSheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetHeader className="shrink-0">
          <SheetTitle>{t("projectPlan.detailGantt.createMilestoneTitle")}</SheetTitle>
        </SheetHeader>
        <form
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          onSubmit={(event) => {
            event.preventDefault();
            submitCreate();
          }}
        >
          <ModalDialogBody variant="form" inset="sheet">
            <div className={formDialogGridClass}>
              <div className={formDialogFieldStackClass}>
                <span className={formDialogFieldLabelClass}>
                  {t("projectPlan.detailGantt.milestoneTitle")}
                </span>
                <Input
                  className={formDialogControlClass}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  autoFocus
                  required
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <span className={formDialogFieldLabelClass}>
                  {t("projectPlan.detailGantt.dueDate")}
                </span>
                <DatePicker
                  className={formDialogControlClass}
                  value={dueDate}
                  onChange={setDueDate}
                  required
                />
              </div>
              {selectableWorkLines.length > 0 ? (
                <div className={formDialogFieldStackClass}>
                  <span className={formDialogFieldLabelClass}>
                    {t("projectPlan.detailGantt.workLines")}
                  </span>
                  <div className="flex max-h-40 flex-col gap-2 overflow-y-auto rounded-lg border border-[var(--shell-border-subtle)] p-2">
                    {selectableWorkLines.map((line) => {
                      const checked = selectedWorkLineIds.includes(line.id);
                      return (
                        <label key={line.id} className="flex items-start gap-2 text-sm">
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(next) => {
                              setSelectedWorkLineIds((prev) =>
                                next
                                  ? [...prev, line.id]
                                  : prev.filter((id) => id !== line.id),
                              );
                            }}
                          />
                          <span>
                            {formatWorkLineLabel(line)}
                            {!line.is_visible_to_crew ? (
                              <span className="ml-1 text-xs text-muted-foreground">
                                {t("projectPlan.detailGantt.hiddenLine")}
                              </span>
                            ) : null}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </ModalDialogBody>
          <SheetFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {t("projectPlan.detailGantt.createMilestone")}
            </Button>
          </SheetFooter>
        </form>
      </CreateSideSheet>

      <TaskViewDialog
        open={Boolean(peekId)}
        onOpenChange={(open) => {
          if (!open) setPeekId(null);
        }}
        task={peekId ? (taskViewById[peekId] ?? null) : null}
        assigneeOptions={assigneeOptions}
        currentUserId={currentUserId}
      />
    </div>
  );
}
