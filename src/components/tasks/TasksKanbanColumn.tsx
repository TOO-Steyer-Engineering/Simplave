"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Check } from "lucide-react";
import { SwipeRevealRow } from "@/components/ui/swipe-reveal-row";
import { CSS } from "@dnd-kit/utilities";
import { useRouter } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import type { TaskKanbanColumn as ColumnData } from "@/lib/tasks/tasks-kanban";
import { type TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import { tenantTaskLinkedEntityHref } from "@/lib/tasks/tenant-task-links";
import type {
  TenantTask,
  TenantTaskAssigneeOption,
  TenantTaskPriority,
  TenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-types";
import { useTaskCardContextActions } from "@/lib/tasks/use-task-context-actions";
import {
  APP_TABLE_SHELL_SURFACE_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_BG_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";
import { TaskKanbanCard } from "./TaskKanbanCard";

type Props = {
  column: ColumnData;
  assigneeOptions: TenantTaskAssigneeOption[];
  canDrag: (task: TenantTask) => boolean;
  fullWidth?: boolean;
  onOpen: (task: TenantTask) => void;
  onEdit: (task: TenantTask) => void;
  showLink: boolean;
  onStatus: (taskId: string, status: TenantTaskStatus) => void;
  onPriority: (taskId: string, priority: TenantTaskPriority) => void;
  onAssign: (taskId: string, assigneeUserId: string | null) => void;
  onNewInStatus: (status: TenantTaskStatus) => void;
  statuses: readonly TenantTaskStatusCatalogRow[];
  statusLabel: string;
  canRename?: boolean;
  onRename?: (label: string) => void;
};

export function TasksKanbanColumn({
  column,
  assigneeOptions,
  canDrag,
  fullWidth = false,
  onOpen,
  onEdit,
  showLink,
  onStatus,
  onPriority,
  onAssign,
  onNewInStatus,
  statuses,
  statusLabel,
  canRename = false,
  onRename,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const { setNodeRef, isOver } = useDroppable({ id: column.status, disabled: isMobile });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "tasks-kanban-column flex h-full min-h-[16rem] flex-col overflow-hidden",
        fullWidth ? "w-full shrink" : "w-[260px] shrink-0",
        APP_TABLE_SHELL_SURFACE_CLASS,
        isOver && "ring-2 ring-primary/40",
      )}
    >
      <AppContextMenuSurface
        actions={[
          {
            id: "new-in-status",
            label: t("contextMenu.task.newInStatus"),
            onSelect: () => onNewInStatus(column.status),
          },
        ]}
        render={
          <div
            className={cn(
              "flex shrink-0 items-center justify-between gap-2 border-b border-[var(--shell-border-subtle)] px-3 py-2.5",
              LIST_TABLE_HEADER_BG_CLASS,
            )}
          />
        }
      >
        <KanbanColumnHeaderLabel
          statusLabel={statusLabel}
          canRename={canRename}
          onRename={onRename}
        />
        <Badge variant="secondary" className="tabular-nums">
          {column.totalCount}
        </Badge>
      </AppContextMenuSurface>

      <SortableContext
        id={column.status}
        items={column.tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2 [scrollbar-gutter:stable]">
          {column.tasks.length === 0 ? (
            <p className="px-1 py-6 text-center text-xs text-muted-foreground">—</p>
          ) : (
            column.tasks.map((task) =>
              !isMobile && canDrag(task) ? (
                <SortableTaskCard
                  key={task.id}
                  task={task}
                  assigneeOptions={assigneeOptions}
                  canEdit={canDrag(task)}
                  onOpen={() => onOpen(task)}
                  onEdit={() => onEdit(task)}
                  showLink={showLink}
                  onStatus={onStatus}
                  onPriority={onPriority}
                  onAssign={onAssign}
                  statuses={statuses}
                />
              ) : (
                <TaskCardWithContextMenu
                  key={task.id}
                  task={task}
                  assigneeOptions={assigneeOptions}
                  canEdit={canDrag(task)}
                  onOpen={() => onOpen(task)}
                  onEdit={() => onEdit(task)}
                  showLink={showLink}
                  onStatus={onStatus}
                  onPriority={onPriority}
                  onAssign={onAssign}
                  statuses={statuses}
                />
              ),
            )
          )}
        </div>
      </SortableContext>

      {column.hiddenCount > 0 ? (
        <p className="shrink-0 border-t border-[var(--shell-border-subtle)] px-3 py-2 text-center text-xs text-muted-foreground">
          {t("dashboard.tasks.kanban.columnMore", { count: column.hiddenCount })}
        </p>
      ) : null}
    </div>
  );
}

function KanbanColumnHeaderLabel({
  statusLabel,
  canRename,
  onRename,
}: {
  statusLabel: string;
  canRename: boolean;
  onRename?: (label: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(statusLabel);

  function commit() {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== statusLabel) onRename?.(trimmed);
    setEditing(false);
    setDraft(statusLabel);
  }

  function cancel() {
    setEditing(false);
    setDraft(statusLabel);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    }
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className={cn(
          LIST_TABLE_HEAD_CLASS,
          "min-w-0 flex-1 rounded border border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] px-1.5 py-0.5 font-semibold leading-5 text-[var(--shell-text-primary)] outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        )}
        aria-label={statusLabel}
      />
    );
  }

  if (canRename && onRename) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(statusLabel);
          setEditing(true);
        }}
        className={cn(
          LIST_TABLE_HEAD_CLASS,
          "min-w-0 truncate text-left font-semibold leading-5 text-[var(--shell-text-primary)] hover:underline",
        )}
      >
        {statusLabel}
      </button>
    );
  }

  return (
    <span
      className={cn(
        LIST_TABLE_HEAD_CLASS,
        "font-semibold leading-5 text-[var(--shell-text-primary)]",
      )}
    >
      {statusLabel}
    </span>
  );
}

type CardContextMenuProps = {
  task: TenantTask;
  assigneeOptions: TenantTaskAssigneeOption[];
  canEdit: boolean;
  onOpen: () => void;
  onEdit: () => void;
  showLink: boolean;
  onStatus: (taskId: string, status: TenantTaskStatus) => void;
  onPriority: (taskId: string, priority: TenantTaskPriority) => void;
  onAssign: (taskId: string, assigneeUserId: string | null) => void;
  statuses: readonly TenantTaskStatusCatalogRow[];
};

function useTaskCardActions({
  task,
  assigneeOptions,
  canEdit,
  onOpen,
  onEdit,
  onStatus,
  onPriority,
  onAssign,
  statuses,
}: Omit<CardContextMenuProps, "showLink">) {
  const t = useT();
  const router = useRouter();
  const linkedHref = tenantTaskLinkedEntityHref(task.linkedEntityType, task.linkedEntityId);

  return useTaskCardContextActions({
    task,
    assigneeOptions,
    statuses,
    canEdit,
    linkedHref,
    t,
    onOpen,
    onEdit,
    onStatus: (status) => onStatus(task.id, status),
    onPriority: (priority) => onPriority(task.id, priority),
    onAssign: (assigneeUserId) => onAssign(task.id, assigneeUserId),
    onOpenLinked: () => {
      if (linkedHref) router.push(linkedHref);
    },
  });
}

function TaskCardWithContextMenu({
  task,
  assigneeOptions,
  canEdit,
  onOpen,
  onEdit,
  showLink,
  onStatus,
  onPriority,
  onAssign,
  statuses,
}: CardContextMenuProps) {
  const contextActions = useTaskCardActions({
    task,
    assigneeOptions,
    canEdit,
    onOpen,
    onEdit,
    onStatus,
    onPriority,
    onAssign,
    statuses,
  });

  // Am Handy: nach rechts wischen (wie im Postfach) setzt die Aufgabe auf den Erledigt-Status.
  const doneStatus = statuses.find((row) => row.kind === "done");
  const card = (
    <TaskKanbanCard
      task={task}
      assigneeOptions={assigneeOptions}
      onOpen={onOpen}
      showLink={showLink}
      contextActions={contextActions}
      statuses={statuses}
    />
  );
  if (!canEdit || !doneStatus || task.status === doneStatus.statusKey) return card;
  return (
    <SwipeRevealRow
      className="w-full rounded-[5px]"
      left={
        <button
          type="button"
          data-task-swipe-done
          className="flex w-full flex-col items-center justify-center gap-1 text-xs font-semibold"
          onClick={() => onStatus(task.id, doneStatus.statusKey)}
        >
          <Check className="size-5" strokeWidth={2} aria-hidden />
          {doneStatus.label}
        </button>
      }
    >
      {card}
    </SwipeRevealRow>
  );
}

function SortableTaskCard({
  task,
  assigneeOptions,
  canEdit,
  onOpen,
  onEdit,
  showLink,
  onStatus,
  onPriority,
  onAssign,
  statuses,
}: CardContextMenuProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  const contextActions = useTaskCardActions({
    task,
    assigneeOptions,
    canEdit,
    onOpen,
    onEdit,
    onStatus,
    onPriority,
    onAssign,
    statuses,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="cursor-grab touch-manipulation active:cursor-grabbing"
    >
      <TaskKanbanCard
        task={task}
        assigneeOptions={assigneeOptions}
        onOpen={onOpen}
        showLink={showLink}
        contextActions={contextActions}
        statuses={statuses}
      />
    </div>
  );
}
