"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  KeyboardSensor,
} from "@dnd-kit/core";
import { AlarmClock, ChevronLeft, ChevronRight, HelpCircle, Kanban, ListChecks } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { appToast } from "@/lib/ui/app-toast";
import {
  assignDashboardTask,
  setDashboardTaskPriority,
  setDashboardTaskStatus,
} from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import { BoardKpiCard } from "@/components/ui/board-kpi-card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_SECONDARY_CONTROL_CLASS } from "@/lib/ui/mobile-tap";
import { useT } from "@/i18n/useT";
import { createKanbanCollisionDetection } from "@/lib/tasks/kanban-collision";
import { groupTasksByStatus, summarizeTasksForKanban } from "@/lib/tasks/tasks-kanban";
import { resolveKanbanDropStatus } from "@/lib/tasks/resolve-kanban-drop-status";
import {
  assertStatusInCatalog,
  displayTaskStatusLabel,
  type TenantTaskStatusCatalogRow,
} from "@/lib/tasks/tenant-task-status-catalog";
import {
  type TenantTask,
  type TenantTaskAssigneeOption,
  type TenantTaskPriority,
  type TenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-types";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_SURFACE_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { cn } from "@/lib/utils";
import { TaskKanbanCard } from "./TaskKanbanCard";
import { TaskStatusSelectItems } from "./TaskStatusSelectItems";
import { TasksKanbanColumn } from "./TasksKanbanColumn";

const COLUMN_SCROLL_STEP_PX = 280;

type Props = {
  tasks: TenantTask[];
  assigneeOptions: TenantTaskAssigneeOption[];
  canEditTask: (task: TenantTask) => boolean;
  onOpen: (task: TenantTask) => void;
  /** Rechtsklick-Menü „Bearbeiten" — öffnet die Peek. */
  onEdit: (task: TenantTask) => void;
  /** Bezug auf der Karte zeigen — im Projektkontext aus. */
  showLink?: boolean;
  /** Spaltenkopf-Menü „Neue Aufgabe in diesem Status". */
  onNewInStatus: (status: TenantTaskStatus) => void;
  statuses: readonly TenantTaskStatusCatalogRow[];
  canManageStatuses?: boolean;
  onRenameStatus?: (statusKey: TenantTaskStatus, label: string) => void;
  /** In eingebetteten Hubs aus: Kennzahlen stehen über der Toolbar. */
  showKpi?: boolean;
};

export function TasksKanbanBoard({
  tasks,
  assigneeOptions,
  canEditTask,
  onOpen,
  onEdit,
  showLink = true,
  onNewInStatus,
  statuses,
  canManageStatuses = false,
  onRenameStatus,
  showKpi = true,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  /** Status-Überschreibungen aus laufendem Drag & Drop, bis der Server-Refresh greift. */
  const [pendingStatus, setPendingStatus] = useState<Record<string, TenantTaskStatus>>({});

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: isMobile ? Number.POSITIVE_INFINITY : 6 },
    }),
    useSensor(KeyboardSensor),
  );
  const catalogKeys = useMemo(() => statuses.map((row) => row.statusKey), [statuses]);
  const collisionDetection = useMemo(
    () => createKanbanCollisionDetection(catalogKeys),
    [catalogKeys],
  );

  const effectiveTasks = useMemo(
    () =>
      tasks.map((task) =>
        pendingStatus[task.id] ? { ...task, status: pendingStatus[task.id] } : task,
      ),
    [tasks, pendingStatus],
  );

  // Überschreibung fallen lassen, sobald der Server denselben Status liefert — sonst
  // würde sie spätere Änderungen aus anderen Quellen dauerhaft überstimmen.
  useEffect(() => {
    setPendingStatus((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const task of tasks) {
        if (next[task.id] && task.status === next[task.id]) {
          delete next[task.id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [tasks]);

  const columns = useMemo(
    () => groupTasksByStatus(effectiveTasks, statuses),
    [effectiveTasks, statuses],
  );
  const statusCounts = useMemo(
    () => Object.fromEntries(columns.map((column) => [column.status, column.totalCount])),
    [columns],
  );
  const firstStatus = columns[0]?.status ?? "open";
  const [activeStatus, setActiveStatus] = useState<TenantTaskStatus>(firstStatus);

  const visibleColumns = useMemo(
    () => (isMobile ? columns.filter((column) => column.status === activeStatus) : columns),
    [activeStatus, columns, isMobile],
  );

  const summary = useMemo(
    () =>
      summarizeTasksForKanban(
        effectiveTasks,
        new Date().toISOString().slice(0, 10),
        statuses,
      ),
    [effectiveTasks, statuses],
  );
  const activeTask = activeId ? effectiveTasks.find((task) => task.id === activeId) ?? null : null;

  useEffect(() => {
    if (!columns.some((column) => column.status === activeStatus)) {
      setActiveStatus(firstStatus);
    }
  }, [activeStatus, columns, firstStatus]);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollState();
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    el.addEventListener("scroll", updateScrollState, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", updateScrollState);
    };
  }, [updateScrollState, effectiveTasks.length]);

  function scrollBoard(direction: "left" | "right") {
    const el = scrollRef.current;
    if (!el) return;
    const delta = direction === "left" ? -COLUMN_SCROLL_STEP_PX : COLUMN_SCROLL_STEP_PX;
    el.scrollBy({ left: delta, behavior: "smooth" });
  }

  function onBoardKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollBoard("left");
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollBoard("right");
    }
  }

  /** Statuswechsel mit optimistischem Update und Rollback — gemeinsam für Drag & Drop und Menü. */
  const applyStatus = useCallback(
    (taskId: string, target: TenantTaskStatus) => {
      setPendingStatus((prev) => ({ ...prev, [taskId]: target }));
      startTransition(async () => {
        const result = await setDashboardTaskStatus(taskId, target);
        if (!result.ok) {
          // Rollback — die Server-Antwort ist maßgeblich (RLS kann das Update ablehnen).
          setPendingStatus((prev) => {
            const next = { ...prev };
            delete next[taskId];
            return next;
          });
          appToast.error(t("saveState.feedback.saveFailed"));
        }
      });
    },
    [t],
  );

  const applyPriority = useCallback(
    (taskId: string, priority: TenantTaskPriority) => {
      startTransition(async () => {
        const result = await setDashboardTaskPriority(taskId, priority);
        if (!result.ok) appToast.error(t("saveState.feedback.saveFailed"));
      });
    },
    [t],
  );

  const applyAssignee = useCallback(
    (taskId: string, assigneeUserId: string | null) => {
      startTransition(async () => {
        const result = await assignDashboardTask(taskId, assigneeUserId);
        if (!result.ok) appToast.error(t("saveState.feedback.saveFailed"));
      });
    },
    [t],
  );

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const taskId = String(event.active.id);
    const containerId =
      event.over?.data?.current && typeof event.over.data.current === "object"
        ? String(
            (event.over.data.current as { sortable?: { containerId?: string } }).sortable
              ?.containerId ?? "",
          )
        : null;
    const target = resolveKanbanDropStatus(
      event.over ? String(event.over.id) : null,
      effectiveTasks,
      catalogKeys,
      containerId || null,
    );
    if (!target) return;

    const current = effectiveTasks.find((task) => task.id === taskId);
    if (!current || current.status === target) return;

    applyStatus(taskId, target);
  }

  const kpiCards = (
    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <BoardKpiCard
        label={t("dashboard.tasks.kanban.kpiOpen")}
        value={String(summary.open)}
        icon={ListChecks}
      />
      <BoardKpiCard
        label={t("dashboard.tasks.kanban.kpiOverdue")}
        value={String(summary.overdue)}
        icon={AlarmClock}
        tone={summary.overdue > 0 ? "warning" : "default"}
      />
      <BoardKpiCard
        label={t("dashboard.tasks.kanban.kpiBlocked")}
        value={String(summary.blocked)}
        icon={HelpCircle}
        tone={summary.blocked > 0 ? "warning" : "default"}
      />
    </div>
  );

  return (
    <>
      {showKpi && !isMobile ? (
        <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="tasks-kanban-kpi-strip">
          <h2
            id="tasks-kanban-kpi-strip"
            className="text-sm font-semibold text-[var(--shell-text-primary)]"
          >
            {t("dashboard.tasks.kanban.kpiStripTitle")}
          </h2>
          {kpiCards}
        </section>
      ) : null}

      <section
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-hidden",
          showLink ? OVERVIEW_PANEL_SURFACE_CLASS : "-mb-4",
        )}
        aria-label={t("dashboard.tasks.kanban.boardLabel")}
      >
        {isMobile ? (
          <div
            className="flex shrink-0 border-b border-[var(--shell-border-subtle)] px-3 py-2"
            data-testid="tasks-kanban-stage-switcher"
          >
            <Select
              value={activeStatus}
              onValueChange={(value) => {
                if (value && assertStatusInCatalog(value, statuses)) setActiveStatus(value);
              }}
            >
              <SelectTrigger
                className={cn("w-full", isMobile && MOBILE_TAP_SECONDARY_CONTROL_CLASS)}
                aria-label={t("dashboard.tasks.kanban.boardLabel")}
              >
                <SelectValue>{displayTaskStatusLabel(activeStatus, statuses, t)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <TaskStatusSelectItems statuses={statuses} counts={statusCounts} t={t} />
              </SelectContent>
            </Select>
          </div>
        ) : (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--shell-border-subtle)] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <Kanban className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <p className="text-xs text-muted-foreground">{t("dashboard.tasks.kanban.scrollHint")}</p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={!canScrollLeft}
                onClick={() => scrollBoard("left")}
                aria-label={t("dashboard.tasks.kanban.scrollLeft")}
              >
                <ChevronLeft className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={!canScrollRight}
                onClick={() => scrollBoard("right")}
                aria-label={t("dashboard.tasks.kanban.scrollRight")}
              >
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        )}

        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          autoScroll
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        >
          <div
            ref={scrollRef}
            tabIndex={isMobile ? undefined : 0}
            role="region"
            aria-label={t("dashboard.tasks.kanban.scrollRegion")}
            onKeyDown={isMobile ? undefined : onBoardKeyDown}
            className={cn(
              "flex min-h-0 flex-1 gap-3 p-3 outline-none",
              isMobile
                ? "flex-col overflow-y-auto overscroll-none"
                : "kanban-board-scroll focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--shell-main-bg)]",
            )}
          >
            {visibleColumns.map((column) => (
              <TasksKanbanColumn
                key={column.status}
                column={column}
                assigneeOptions={assigneeOptions}
                canDrag={canEditTask}
                fullWidth={isMobile}
                onOpen={onOpen}
                onEdit={onEdit}
                showLink={showLink}
                onStatus={applyStatus}
                onPriority={applyPriority}
                onAssign={applyAssignee}
                onNewInStatus={onNewInStatus}
                statuses={statuses}
                statusLabel={displayTaskStatusLabel(column.status, statuses, t)}
                canRename={canManageStatuses}
                onRename={
                  onRenameStatus
                    ? (label) => onRenameStatus(column.status, label)
                    : undefined
                }
              />
            ))}
          </div>
          <DragOverlay>
            {activeTask ? (
              <TaskKanbanCard
                task={activeTask}
                assigneeOptions={assigneeOptions}
                dragging
                showLink={showLink}
                statuses={statuses}
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </section>
    </>
  );
}
