"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableContextRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TaskStatusSelectItems } from "@/components/tasks/TaskStatusSelectItems";
import { TaskTagFilterPanel } from "@/components/tasks/TaskTagFilterPanel";
import { useT } from "@/i18n/useT";
import { commitEditableValue, type CellCommitResult } from "@/components/browse/commit-editable-value";
import { EditableCell } from "@/components/browse/editable-cell";
import type { TenantTaskCellPatch } from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import { TaskAssigneeSelect } from "@/components/tasks/TaskAssigneeSelect";
import { TaskTagsEditor } from "@/components/tasks/TaskTagsEditor";
import { DatePicker } from "@/components/ui/date-picker";
import { TaskFileCellPopover } from "@/components/tasks/TaskFileCellPopover";
import {
  tenantTaskLinkedEntityHref,
  formatTaskLinkedDisplay,
  isExternalTaskLinkType,
  resolveTaskLinkLabel,
  type TenantTaskLinkType,
} from "@/lib/tasks/tenant-task-links";
import { filterAssigneeOptionsForActor } from "@/lib/tasks/tenant-tasks-assignment-policy";
import { TASKS_LIST_TABLE_CLASS } from "@/lib/tasks/tasks-ui-patterns";
import { listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import { selectionIsEmpty } from "@/lib/ui/selection-is-empty";
import { formDialogControlClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { isOpaqueUserIdLabel } from "@/lib/tasks/assignee-display";
import { shortTaskId } from "@/lib/tasks/tenant-tasks-types";
import {
  displayTaskStatusLabel,
  type TenantTaskStatusCatalogRow,
} from "@/lib/tasks/tenant-task-status-catalog";
import {
  type TenantTask,
  type TenantTaskAssigneeOption,
  type TenantTaskFormInitial,
  type TenantTaskLinkOption,
  type TenantTaskPriority,
  type TenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-types";
import {
  taskPriorityBadgeVariant,
  taskStatusBadgeVariant,
} from "@/lib/ui/status-badge-variants";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { TaskFileCellSummary } from "@/lib/tasks/tenant-task-file-links";

export type TaskBrowseColumnId =
  | "id"
  | "name"
  | "priority"
  | "assignee"
  | "start"
  | "due"
  | "linked"
  | "status"
  | "tags"
  | "files";

/** Sortierbare Spalten (Referenzmuster: Plan/Budget-Spaltenkopf). */
export type TaskBrowseSortKey = "id" | "name" | "due";
/** Filterbare Spalten (Dropdown im Spaltenkopf). */
export type TaskBrowseFilterKey = "priority" | "assignee" | "status";
type TaskFilterOption = { value: string; label: string; count?: number };

type Props = {
  tasks: TenantTask[];
  taskViewById: Record<string, TenantTaskFormInitial>;
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  tagSuggestions: string[];
  fileSummariesByTaskId: Record<string, TaskFileCellSummary>;
  onFileSummaryChange: (taskId: string, summary: TaskFileCellSummary) => void;
  fileLinkErrorMessage: (error: string) => string;
  currentUserId: string;
  canAssignToOthers: boolean;
  emptyMessage: string;
  onOpenPeek: (view: TenantTaskFormInitial) => void;
  canEditTask: (view: TenantTaskFormInitial) => boolean;
  onPatchTask: (taskId: string, patch: TenantTaskCellPatch) => Promise<CellCommitResult>;
  onUnlinkTask?: (taskId: string) => void;
  statuses: readonly TenantTaskStatusCatalogRow[];
  layout: ListBrowseTableLayout<TaskBrowseColumnId>;
  sort: { key: TaskBrowseSortKey | null; order: "asc" | "desc" };
  onSort: (key: TaskBrowseSortKey, order: "asc" | "desc") => void;
  onClearSort: () => void;
  filters: Record<TaskBrowseFilterKey, string>;
  filterOptions: Record<TaskBrowseFilterKey, TaskFilterOption[]>;
  onFilterChange: (key: TaskBrowseFilterKey, value: string) => void;
  tagFilters: string[];
  onTagFiltersChange: (tags: string[]) => void;
  statusCounts?: Record<string, number>;
  showQuickRow?: boolean;
  onQuickCreate?: (title: string) => void;
  quickRowPending?: boolean;
  /** In eingebettetem Hub: keine eigene Kartenkante. */
  shellClassName?: string;
};

const TASK_PRIORITY_VALUES = ["low", "normal", "high"] as const;
const LINK_NONE = "__none__";

function assigneeLabel(
  userId: string | null,
  options: TenantTaskAssigneeOption[],
  t: (key: string) => string,
): string {
  if (!userId) return t("dashboard.tasks.unassigned");
  const name = options.find((o) => o.userId === userId)?.displayName ?? "";
  if (!name || isOpaqueUserIdLabel(name, userId)) return t("dashboard.tasks.unnamedUser");
  return name;
}

function linkSelectValue(task: TenantTask): string {
  if (!task.linkedEntityType) return LINK_NONE;
  if (task.linkedEntityId) return `${task.linkedEntityType}\0${task.linkedEntityId}`;
  return task.linkedEntityType;
}

function parseLinkSelectValue(value: string): {
  linkedEntityType: string;
  linkedEntityId: string;
} {
  if (value === LINK_NONE) return { linkedEntityType: "", linkedEntityId: "" };
  const sep = value.indexOf("\0");
  if (sep === -1) return { linkedEntityType: value, linkedEntityId: "" };
  return {
    linkedEntityType: value.slice(0, sep),
    linkedEntityId: value.slice(sep + 1),
  };
}

type RowProps = {
  task: TenantTask;
  view: TenantTaskFormInitial | undefined;
  layout: ListBrowseTableLayout<TaskBrowseColumnId>;
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  tagSuggestions: string[];
  fileSummariesByTaskId: Record<string, TaskFileCellSummary>;
  onFileSummaryChange: (taskId: string, summary: TaskFileCellSummary) => void;
  fileLinkErrorMessage: (error: string) => string;
  currentUserId: string;
  canAssignToOthers: boolean;
  editable: boolean;
  onOpenPeek: (view: TenantTaskFormInitial) => void;
  onPatchTask: (taskId: string, patch: TenantTaskCellPatch) => Promise<CellCommitResult>;
  onUnlinkTask?: (taskId: string) => void;
  statuses: readonly TenantTaskStatusCatalogRow[];
  statusCounts?: Record<string, number>;
  t: (key: string) => string;
  fmt: { date: (value: string) => string };
  openColumn: TaskBrowseColumnId | null;
  onOpenColumn: (column: TaskBrowseColumnId) => void;
  onCloseColumn: () => void;
};

function TaskBrowseTableRow({
  task,
  view,
  layout,
  assigneeOptions,
  linkOptions,
  tagSuggestions,
  fileSummariesByTaskId,
  onFileSummaryChange,
  fileLinkErrorMessage,
  currentUserId,
  canAssignToOthers,
  editable,
  onOpenPeek,
  onPatchTask,
  onUnlinkTask,
  statuses,
  statusCounts,
  t,
  fmt,
  openColumn,
  onOpenColumn,
  onCloseColumn,
}: RowProps) {
  const linkedHref = tenantTaskLinkedEntityHref(task.linkedEntityType, task.linkedEntityId);
  const visibleAssignees = filterAssigneeOptionsForActor(
    assigneeOptions,
    currentUserId,
    canAssignToOthers,
  );

  const [priorityValue, setPriorityValue] = useState(task.priority);
  const [statusValue, setStatusValue] = useState(task.status);
  const [assigneeValue, setAssigneeValue] = useState(task.assigneeUserId ?? "");
  const [startValue, setStartValue] = useState(task.startDate ?? "");
  const [dueValue, setDueValue] = useState(task.dueDate ?? "");
  const [linkedValue, setLinkedValue] = useState(linkSelectValue(task));
  const [tagsValue, setTagsValue] = useState(task.tags);
  const tagsValueRef = useRef(tagsValue);
  tagsValueRef.current = tagsValue;
  const taskTagsKey = task.tags.join("\0");

  useEffect(() => setPriorityValue(task.priority), [task.priority]);
  useEffect(() => setStatusValue(task.status), [task.status]);
  useEffect(() => setAssigneeValue(task.assigneeUserId ?? ""), [task.assigneeUserId]);
  useEffect(() => setStartValue(task.startDate ?? ""), [task.startDate]);
  useEffect(() => setDueValue(task.dueDate ?? ""), [task.dueDate]);
  useEffect(() => setLinkedValue(linkSelectValue(task)), [
    task.linkedEntityType,
    task.linkedEntityId,
  ]);
  useEffect(() => {
    setTagsValue(task.tags);
    // Tags nur bei Aufgabenwechsel oder geändertem Inhalt, nicht bei neuer Array-Referenz.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by id + joined tags
  }, [task.id, taskTagsKey]);

  const rowActions: ListTableRowAction[] = [
    {
      id: "open",
      label: t("projects.list.open"),
      onSelect: () => {
        if (view) onOpenPeek(view);
      },
      hidden: !view,
    },
    {
      id: "edit",
      label: t("common.edit"),
      onSelect: () => {
        if (view) onOpenPeek(view);
      },
      hidden: !view || !editable,
      separatorBefore: true,
    },
    {
      id: "unlink",
      label: t("collections.unlink"),
      onSelect: () => onUnlinkTask?.(task.id),
      hidden: !onUnlinkTask,
      separatorBefore: true,
    },
  ];

  const linkedDisplay =
    task.linkedEntityType && task.linkedEntityLabel ? (
      linkedHref ? (
        <Link href={linkedHref} className="ui-link">
          {formatTaskLinkedDisplay(task.linkedEntityType, task.linkedEntityLabel, t) ??
            task.linkedEntityLabel}
        </Link>
      ) : (
        formatTaskLinkedDisplay(task.linkedEntityType, task.linkedEntityLabel, t) ??
          task.linkedEntityLabel
      )
    ) : (
      "—"
    );

  const linkedEditable = editable && !isExternalTaskLinkType(task.linkedEntityType);

  const tagsDisplay =
    task.tags.length > 0 ? (
      <span className="truncate" title={task.tags.join(", ")}>{task.tags.join(", ")}</span>
    ) : (
      "—"
    );

  function savePriority(next: TenantTaskPriority) {
    return commitEditableValue({
      previous: priorityValue,
      next,
      setValue: setPriorityValue,
      save: (value) => onPatchTask(task.id, { priority: value }),
    }).then((result) => {
      if (result.ok) onCloseColumn();
      return result;
    });
  }

  function saveStatus(next: TenantTaskStatus) {
    return commitEditableValue({
      previous: statusValue,
      next,
      setValue: setStatusValue,
      save: (value) => onPatchTask(task.id, { status: value }),
    }).then((result) => {
      if (result.ok) onCloseColumn();
      return result;
    });
  }

  function saveAssignee(next: string) {
    return commitEditableValue({
      previous: assigneeValue,
      next,
      setValue: setAssigneeValue,
      save: (value) => onPatchTask(task.id, { assigneeUserId: value.trim() || null }),
    }).then((result) => {
      if (result.ok) onCloseColumn();
      return result;
    });
  }

  function saveStart(next: string) {
    const normalized = next.trim();
    return commitEditableValue({
      previous: startValue,
      next: normalized,
      setValue: setStartValue,
      save: (value) => onPatchTask(task.id, { startDate: value.trim() || null }),
    });
  }

  function saveDue(next: string) {
    const normalized = next.trim();
    return commitEditableValue({
      previous: dueValue,
      next: normalized,
      setValue: setDueValue,
      save: (value) => onPatchTask(task.id, { dueDate: value.trim() || null }),
    });
  }

  function saveLinked(next: string) {
    return commitEditableValue({
      previous: linkedValue,
      next,
      setValue: setLinkedValue,
      save: (value) => {
        const { linkedEntityType, linkedEntityId } = parseLinkSelectValue(value);
        const resolvedLabel = resolveTaskLinkLabel(
          linkedEntityType,
          linkedEntityId,
          "",
          linkOptions,
        );
        return onPatchTask(task.id, {
          linkedEntityType: (linkedEntityType || null) as TenantTaskLinkType | null,
          linkedEntityId: linkedEntityId || null,
          linkedEntityLabel: resolvedLabel,
        });
      },
    }).then((result) => {
      if (result.ok) onCloseColumn();
      return result;
    });
  }

  function persistTags(next: string[], closeEditor: boolean) {
    return commitEditableValue({
      previous: tagsValueRef.current,
      next,
      setValue: setTagsValue,
      save: (value) => onPatchTask(task.id, { tags: value }),
    }).then((result) => {
      if (result.ok) {
        if (closeEditor) onCloseColumn();
      }
      return result;
    });
  }

  function closeTagsEditor() {
    setTagsValue(task.tags);
    onCloseColumn();
  }

  function openTagsEditor() {
    setTagsValue(task.tags);
    onOpenColumn("tags");
  }

  return (
    <AppTableContextRow key={task.id} contextMenuActions={rowActions}>
      {layout.isColumnVisible("id") ? (
        <AppTableCell className="min-w-0 truncate font-mono text-xs text-muted-foreground select-text">
          {shortTaskId(task.id)}
        </AppTableCell>
      ) : null}
      <AppTableCell className={listTableNameCellCol()}>
        <ListTablePrimaryLink
          label={task.title}
          onClick={() => {
            if (!selectionIsEmpty()) return;
            if (view) onOpenPeek(view);
          }}
        />
      </AppTableCell>
      {layout.isColumnVisible("priority") ? (
        <AppTableCell className="py-2">
          <EditableCell
            disabled={!editable}
            open={openColumn === "priority"}
            onOpen={() => onOpenColumn("priority")}
            onClose={onCloseColumn}
            display={
              <Badge
                variant={taskPriorityBadgeVariant(task.priority)}
                className="max-w-full truncate text-[0.65rem]"
              >
                {t(`dashboard.tasks.priority.${task.priority}`)}
              </Badge>
            }
            editor={
              <Select
                value={priorityValue}
                onValueChange={(next) => {
                  if (!next) return;
                  void savePriority(next as TenantTaskPriority);
                }}
              >
                <SelectTrigger
                  className={cn(formDialogControlClass, "h-8 min-w-[8rem] justify-start text-left font-medium")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="start">
                  {TASK_PRIORITY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`dashboard.tasks.priority.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("assignee") ? (
        <AppTableCell className="min-w-0 truncate text-sm">
          <EditableCell
            disabled={!editable}
            open={openColumn === "assignee"}
            onOpen={() => onOpenColumn("assignee")}
            onClose={onCloseColumn}
            display={assigneeLabel(task.assigneeUserId, assigneeOptions, t)}
            editor={
              <TaskAssigneeSelect
                value={assigneeValue}
                onChange={(next) => {
                  void saveAssignee(next);
                }}
                options={visibleAssignees}
                className="min-w-[10rem]"
              />
            }
          />
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("start") ? (
        <AppTableCell className="text-xs tabular-nums text-muted-foreground">
          <DatePicker
            value={startValue}
            onChange={(iso) => {
              void saveStart(iso);
            }}
            aria-label={t("dashboard.tasks.form.startDate")}
            placeholder="—"
            formatSelected={(iso) => fmt.date(iso)}
            className="h-8 w-[10rem] border-0 shadow-none"
            disabled={!editable}
          />
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("due") ? (
        <AppTableCell className="text-xs tabular-nums text-muted-foreground">
          <DatePicker
            value={dueValue}
            onChange={(iso) => {
              void saveDue(iso);
            }}
            aria-label={t("dashboard.tasks.due")}
            placeholder="—"
            formatSelected={(iso) => fmt.date(iso)}
            className="h-8 w-[10rem] border-0 shadow-none"
            disabled={!editable}
          />
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("linked") ? (
        <AppTableCell className="truncate text-sm" title={task.linkedEntityLabel ?? undefined}>
          <EditableCell
            disabled={!linkedEditable}
            open={openColumn === "linked"}
            onOpen={() => onOpenColumn("linked")}
            onClose={onCloseColumn}
            display={linkedDisplay}
            editor={
              <Select
                value={linkedValue}
                onValueChange={(next) => {
                  if (!next) return;
                  void saveLinked(next);
                }}
              >
                <SelectTrigger
                  className={cn(formDialogControlClass, "h-8 min-w-[12rem] justify-start text-left font-medium")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="start">
                  <SelectItem value={LINK_NONE}>{t("dashboard.tasks.form.noLink")}</SelectItem>
                  {linkOptions.map((option) => (
                    <SelectItem
                      key={`${option.type}\0${option.id}`}
                      value={`${option.type}\0${option.id}`}
                    >
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("status") ? (
        <AppTableCell className="py-2">
          <EditableCell
            disabled={!editable}
            open={openColumn === "status"}
            onOpen={() => onOpenColumn("status")}
            onClose={onCloseColumn}
            display={
              <Badge
                variant={taskStatusBadgeVariant(task.status)}
                className="max-w-full truncate text-[0.65rem]"
              >
                {displayTaskStatusLabel(task.status, statuses, t)}
              </Badge>
            }
            editor={
              <Select
                value={statusValue}
                onValueChange={(next) => {
                  if (!next) return;
                  void saveStatus(next as TenantTaskStatus);
                }}
              >
                <SelectTrigger
                  className={cn(formDialogControlClass, "h-8 min-w-[10rem] justify-start text-left font-medium")}
                >
                  <SelectValue>
                    {displayTaskStatusLabel(statusValue, statuses, t)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent align="start">
                  <TaskStatusSelectItems statuses={statuses} counts={statusCounts} t={t} />
                </SelectContent>
              </Select>
            }
          />
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("tags") ? (
        <AppTableCell className="min-w-0 truncate text-sm">
          <EditableCell
            disabled={!editable}
            open={openColumn === "tags"}
            onOpen={openTagsEditor}
            onClose={() => {
              void persistTags(tagsValueRef.current, true);
            }}
            onCancel={closeTagsEditor}
            display={tagsDisplay}
            editor={
              <TaskTagsEditor
                value={tagsValue}
                suggestions={tagSuggestions}
                onChange={(next) => {
                  void persistTags(next, false);
                }}
              />
            }
          />
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("files") ? (
        <AppTableCell className="min-w-0 truncate text-sm text-muted-foreground">
          {view ? (
            <TaskFileCellPopover
              task={view}
              summary={
                fileSummariesByTaskId[task.id] ?? {
                  attachmentCount: 0,
                  attachmentNames: [],
                  links: [],
                }
              }
              canMutate={editable}
              onSummaryChange={(summary) => onFileSummaryChange(task.id, summary)}
              fileLinkErrorMessage={fileLinkErrorMessage}
              statuses={statuses}
              open={openColumn === "files"}
              onOpen={() => onOpenColumn("files")}
              onClose={onCloseColumn}
            />
          ) : (
            "—"
          )}
        </AppTableCell>
      ) : null}
    </AppTableContextRow>
  );
}

export function TasksBrowseTable({
  tasks,
  taskViewById,
  assigneeOptions,
  linkOptions,
  tagSuggestions,
  fileSummariesByTaskId,
  onFileSummaryChange,
  fileLinkErrorMessage,
  currentUserId,
  canAssignToOthers,
  emptyMessage,
  onOpenPeek,
  canEditTask,
  onPatchTask,
  layout,
  sort,
  onSort,
  onClearSort,
  filters,
  filterOptions,
  onFilterChange,
  tagFilters,
  onTagFiltersChange,
  onUnlinkTask,
  showQuickRow,
  onQuickCreate,
  quickRowPending,
  statuses,
  statusCounts,
  shellClassName,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const [quickTitle, setQuickTitle] = useState("");
  const [openCell, setOpenCell] = useState<{
    taskId: string;
    column: TaskBrowseColumnId;
  } | null>(null);
  const resize = (id: TaskBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable
      className={TASKS_LIST_TABLE_CLASS}
      style={{ minWidth: layout.tableMinWidth }}
      shellClassName={shellClassName}
    >
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) => layout.getWidth(id as TaskBrowseColumnId))}
      />
      <AppTableHeader>
        <TableRow>
          {layout.isColumnVisible("id") ? (
            <AppTableHead onResizeStart={resize("id")}>
              <AppTableColumnHeader
                title={t("common.id")}
                sortActive={sort.key === "id"}
                sortOrder={sort.order}
                onSortAsc={() => onSort("id", "asc")}
                onSortDesc={() => onSort("id", "desc")}
                onClearSort={onClearSort}
              />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("name")}>
            <AppTableColumnHeader
              title={t("common.name")}
              sortActive={sort.key === "name"}
              sortOrder={sort.order}
              onSortAsc={() => onSort("name", "asc")}
              onSortDesc={() => onSort("name", "desc")}
              onClearSort={onClearSort}
            />
          </AppTableHead>
          {layout.isColumnVisible("priority") ? (
            <AppTableHead onResizeStart={resize("priority")}>
              <AppTableColumnHeader
                title={t("dashboard.tasks.form.priority")}
                sortable={false}
                filterOptions={filterOptions.priority}
                filterValue={filters.priority}
                onFilterChange={(value) => onFilterChange("priority", value)}
                filterActive={Boolean(filters.priority)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("assignee") ? (
            <AppTableHead onResizeStart={resize("assignee")}>
              <AppTableColumnHeader
                title={t("dashboard.tasks.assignee")}
                sortable={false}
                filterOptions={filterOptions.assignee}
                filterValue={filters.assignee}
                onFilterChange={(value) => onFilterChange("assignee", value)}
                filterActive={Boolean(filters.assignee)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("start") ? (
            <AppTableHead onResizeStart={resize("start")}>
              <AppTableColumnHeader title={t("dashboard.tasks.form.startDate")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("due") ? (
            <AppTableHead onResizeStart={resize("due")}>
              <AppTableColumnHeader
                title={t("dashboard.tasks.due")}
                sortActive={sort.key === "due"}
                sortOrder={sort.order}
                onSortAsc={() => onSort("due", "asc")}
                onSortDesc={() => onSort("due", "desc")}
                onClearSort={onClearSort}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("linked") ? (
            <AppTableHead onResizeStart={resize("linked")}>
              <AppTableColumnHeader title={t("dashboard.tasks.table.linked")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("status") ? (
            <AppTableHead onResizeStart={resize("status")}>
              <AppTableColumnHeader
                title={t("common.status")}
                sortable={false}
                filterOptions={filterOptions.status}
                filterValue={filters.status}
                onFilterChange={(value) => onFilterChange("status", value)}
                filterActive={Boolean(filters.status)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("tags") ? (
            <AppTableHead onResizeStart={resize("tags")}>
              <AppTableColumnHeader
                title={t("dashboard.tasks.table.tags")}
                sortable={false}
                filterPanel={
                  <TaskTagFilterPanel
                    suggestions={tagSuggestions}
                    value={tagFilters}
                    onChange={onTagFiltersChange}
                  />
                }
                filterActive={tagFilters.length > 0}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("files") ? (
            <AppTableHead onResizeStart={resize("files")}>
              <AppTableColumnHeader title={t("dashboard.tasks.table.files")} sortable={false} />
            </AppTableHead>
          ) : null}
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {tasks.length === 0 && !showQuickRow ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          <>
            {tasks.map((task) => {
              const view = taskViewById[task.id];
              return (
                <TaskBrowseTableRow
                  key={task.id}
                  task={task}
                  view={view}
                  layout={layout}
                  assigneeOptions={assigneeOptions}
                  linkOptions={linkOptions}
                  tagSuggestions={tagSuggestions}
                  fileSummariesByTaskId={fileSummariesByTaskId}
                  onFileSummaryChange={onFileSummaryChange}
                  fileLinkErrorMessage={fileLinkErrorMessage}
                  currentUserId={currentUserId}
                  canAssignToOthers={canAssignToOthers}
                  editable={Boolean(view && canEditTask(view))}
                  onOpenPeek={onOpenPeek}
                  onPatchTask={onPatchTask}
                  onUnlinkTask={onUnlinkTask}
                  statuses={statuses}
                  statusCounts={statusCounts}
                  t={t}
                  fmt={fmt}
                  openColumn={openCell?.taskId === task.id ? openCell.column : null}
                  onOpenColumn={(column) => setOpenCell({ taskId: task.id, column })}
                  onCloseColumn={() =>
                    setOpenCell((cur) => (cur?.taskId === task.id ? null : cur))
                  }
                />
              );
            })}
            {showQuickRow ? (
              <TableRow>
                {layout.isColumnVisible("id") ? <AppTableCell /> : null}
                <AppTableCell>
                  <Input
                    value={quickTitle}
                    disabled={quickRowPending}
                    placeholder={t("dashboard.tasks.form.titlePlaceholder")}
                    aria-label={t("dashboard.tasks.form.titlePlaceholder")}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setQuickTitle("");
                        return;
                      }
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      const title = quickTitle.trim();
                      if (!title) return;
                      onQuickCreate?.(title);
                      setQuickTitle("");
                    }}
                  />
                </AppTableCell>
                {layout.isColumnVisible("priority") ? <AppTableCell /> : null}
                {layout.isColumnVisible("assignee") ? <AppTableCell /> : null}
                {layout.isColumnVisible("start") ? <AppTableCell /> : null}
                {layout.isColumnVisible("due") ? <AppTableCell /> : null}
                {layout.isColumnVisible("linked") ? <AppTableCell /> : null}
                {layout.isColumnVisible("status") ? <AppTableCell /> : null}
                {layout.isColumnVisible("tags") ? <AppTableCell /> : null}
                {layout.isColumnVisible("files") ? <AppTableCell /> : null}
              </TableRow>
            ) : null}
          </>
        )}
      </TableBody>
    </AppTable>
  );
}
