"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { TaskPeekSheet, type TaskPeekState } from "@/components/tasks/TaskPeekSheet";
import {
  TasksBrowseTable,
  type TaskBrowseColumnId,
  type TaskBrowseFilterKey,
  type TaskBrowseSortKey,
} from "@/components/tasks/TasksBrowseTable";
import { TasksCalendarView } from "@/components/tasks/TasksCalendarView";
import { TasksKanbanBoard } from "@/components/tasks/TasksKanbanBoard";
import { BoardKpiCard } from "@/components/ui/board-kpi-card";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { AlarmClock, HelpCircle, ListChecks } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_SECONDARY_ROW_CLASS } from "@/lib/ui/mobile-tap";
import { useT } from "@/i18n/useT";
import {
  ProjectDetailFolderToolbar,
  useProjectDetailFolderToolbarOptional,
} from "@/components/projects/ProjectDetailFolderToolbar";
import { tasksKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";
import {
  mergeSeededHasMore,
  mergeSeededListById,
} from "@/lib/query/merge-seeded-list-by-id";
import { taskMatchesTagFilters } from "@/lib/tasks/task-matches-tag-filters";
import { canEditTenantTask } from "@/lib/tasks/tenant-tasks-assignment-policy";
import {
  mapTenantTaskToFormInitial,
} from "@/lib/tasks/tenant-tasks-types";
import { displayTaskStatusLabel } from "@/lib/tasks/tenant-task-status-catalog";
import {
  countTasksByStatus,
  withFilterCounts,
} from "@/lib/tasks/count-tasks-by-status";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import type { CellCommitResult } from "@/components/browse/commit-editable-value";
import {
  createTaskFromDialog,
  patchTenantTaskCell,
  type TenantTaskCellPatch,
} from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import { loadMoreTasks } from "@/app/(main)/dashboard/tasks/_actions/load-more-tasks";
import { reloadTaskFileSummaries } from "@/app/(main)/dashboard/tasks/_actions/task-file-links";
import { renameTenantTaskStatus } from "@/app/(main)/settings/modules/tasks/status-actions";
import { appendTasksPage } from "@/lib/tasks/list-tenant-tasks-page";
import { summarizeTasksForKanban } from "@/lib/tasks/tasks-kanban";
import { appToast } from "@/lib/ui/app-toast";
import { OVERVIEW_KPI_STRIP_CLASS } from "@/lib/ui/overview-dashboard-patterns";
import { APP_TABLE_SHELL_INSET_CLASS } from "@/lib/ui/list-table-patterns";
import type { TenantTaskLinkType } from "@/lib/tasks/tenant-task-links";
import type { CalendarMonth } from "@/lib/tasks/tasks-calendar";
import {
  TASKS_LIST_COL_MIN_WIDTHS,
  TASKS_LIST_COL_WIDTHS,
} from "@/lib/tasks/tasks-ui-patterns";
import {
  useListBrowseTableLayout,
  type ListBrowseColumnDef,
} from "@/lib/ui/list-browse-table";
import type {
  TenantTask,
  TenantTaskAssigneeOption,
  TenantTaskFormInitial,
  TenantTaskLinkOption,
  TenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-types";
import type { TaskFileCellSummary } from "@/lib/tasks/tenant-task-file-links";
import { withSearchParam } from "@/lib/url/with-search-param";

type Props = {
  tasks: TenantTask[];
  hasMore: boolean;
  taskViewById: Record<string, TenantTaskFormInitial>;
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  tagSuggestions: string[];
  fileSummariesByTaskId: Record<string, TaskFileCellSummary>;
  currentUserId: string;
  canAssignToOthers: boolean;
  statuses: readonly TenantTaskStatusCatalogRow[];
  canManageStatuses: boolean;
  canCreate?: boolean;
  onTaskCreated?: (taskId: string) => Promise<void>;
  /** Hub: Verknüpfung zur Sammlung lösen. Fehlt auf Alltag / Projekt-Aufgaben. */
  onUnlinkTask?: (taskId: string) => void;
  /**
   * Auf eine Entität eingeschränkte Ansicht (z. B. Projekt-Aufgabenseite):
   * eigener Titel, vorbelegter Bezug beim Anlegen, keine Bezugsspalte.
   * Sammlungs-Hub: nur collectionId — Bezugsspalte bleibt sichtbar.
   */
  scope?: {
    title: string;
    linkedEntityType?: TenantTaskLinkType;
    linkedEntityId?: string;
    collectionId?: string;
  };
};

const TASK_PRIORITY_VALUES = ["low", "normal", "high"] as const;
/** Sentinel-Wert im Zuständig-Filter für „nicht zugewiesen". */
const UNASSIGNED_FILTER = "__unassigned__";
/** Merkt die zuletzt gewählte Ansicht über Seitenwechsel hinweg. */
const VIEW_STORAGE_KEY = "easy-erp:tasks-view";

type TasksView = "list" | "kanban" | "calendar";

export function TasksListClient({
  tasks: tasksProp,
  hasMore: hasMoreProp,
  taskViewById: _taskViewByIdProp,
  assigneeOptions: assigneeOptionsProp,
  linkOptions: linkOptionsProp,
  tagSuggestions: tagSuggestionsProp,
  fileSummariesByTaskId: fileSummariesByTaskIdProp,
  currentUserId,
  canAssignToOthers,
  statuses,
  canManageStatuses,
  canCreate = true,
  onTaskCreated,
  onUnlinkTask,
  scope,
}: Props) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const tapRow = isMobile ? MOBILE_TAP_SECONDARY_ROW_CLASS : undefined;
  const folderToolbar = useProjectDetailFolderToolbarOptional();
  const inFolderRow = Boolean(folderToolbar);
  const { tenantId } = useQueryScope();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const taskDeepLinkRef = useRef<string | null>(null);

  const listScope = useMemo(() => {
    if (!scope) return null;
    return {
      ...(scope.linkedEntityType && scope.linkedEntityId
        ? { linkedEntityType: scope.linkedEntityType, linkedEntityId: scope.linkedEntityId }
        : {}),
      ...(scope.collectionId ? { collectionId: scope.collectionId } : {}),
    };
  }, [scope]);

  const scopedToLinkedEntity = Boolean(scope?.linkedEntityType && scope?.linkedEntityId);
  const collectionScoped = Boolean(scope?.collectionId);

  const listKey = useMemo(
    () => tasksKeys.list(tenantId, listScope),
    [tenantId, listScope],
  );
  const hasMoreKey = useMemo(() => [...listKey, "hasMore"] as const, [listKey]);

  const tasks = useRscSeededQuery({
    queryKey: listKey,
    initialData: tasksProp,
    merge: mergeSeededListById,
  });
  const hasMore = useRscSeededQuery({
    queryKey: hasMoreKey,
    initialData: hasMoreProp,
    merge: (seedHasMore, cachedHasMore) =>
      mergeSeededHasMore({
        seedHasMore,
        cachedHasMore,
        seedLength: tasksProp.length,
        cachedLength: queryClient.getQueryData<TenantTask[]>(listKey)?.length,
      }),
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const taskViewById = useMemo(() => {
    const map: Record<string, TenantTaskFormInitial> = {};
    for (const task of tasks) {
      map[task.id] = mapTenantTaskToFormInitial(task);
    }
    return map;
  }, [tasks]);
  const assigneeOptions = useRscSeededQuery({
    queryKey: tasksKeys.assignees(tenantId),
    initialData: assigneeOptionsProp,
  });
  const linkOptions = useRscSeededQuery({
    queryKey: tasksKeys.linkOptions(tenantId),
    initialData: linkOptionsProp,
  });
  const tagSuggestions = useRscSeededQuery({
    queryKey: [...tasksKeys.all(tenantId), "tagSuggestions"] as const,
    initialData: tagSuggestionsProp,
  });
  const fileSummariesQueryKey = useMemo(
    () => [...tasksKeys.list(tenantId, listScope), "fileSummaries"] as const,
    [tenantId, listScope],
  );
  const fileSummariesByTaskId = useRscSeededQuery({
    queryKey: fileSummariesQueryKey,
    initialData: fileSummariesByTaskIdProp,
  });
  const listedTaskIdsKey = useMemo(() => tasks.map((task) => task.id).join("\0"), [tasks]);
  const prevListedTaskIdsKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevListedTaskIdsKeyRef.current === listedTaskIdsKey) return;
    const isInitial = prevListedTaskIdsKeyRef.current === null;
    prevListedTaskIdsKeyRef.current = listedTaskIdsKey;
    if (isInitial) return;

    let cancelled = false;
    const taskIds = tasks.map((task) => task.id);
    void reloadTaskFileSummaries(taskIds).then((next) => {
      if (!cancelled) queryClient.setQueryData(fileSummariesQueryKey, next);
    });
    return () => {
      cancelled = true;
    };
  }, [listedTaskIdsKey, tasks, queryClient, fileSummariesQueryKey]);

  const [view, setView] = useState<TasksView>("list");
  const [calendarMonth, setCalendarMonth] = useState<CalendarMonth>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [peek, setPeek] = useState<TaskPeekState>({ mode: "closed" });
  const [sort, setSort] = useState<{ key: TaskBrowseSortKey | null; order: "asc" | "desc" }>({
    key: null,
    order: "asc",
  });
  const [filters, setFilters] = useState<Record<TaskBrowseFilterKey, string>>({
    priority: "",
    assignee: "",
    status: "",
  });
  const [tagFilters, setTagFilters] = useState<string[]>([]);

  // Gemerkte Ansicht erst nach dem Mounten übernehmen — sonst weicht der erste
  // Client-Render von der Server-Ausgabe ab.
  useEffect(() => {
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (stored === "kanban" || stored === "list" || stored === "calendar") setView(stored);
  }, []);

  // Phone: nur Kanban — Liste/Kalender brauchen zu viel Breite.
  const displayView: TasksView = isMobile ? "kanban" : view;

  useEffect(() => {
    const fromQuery = searchParams.get("task");
    if (!fromQuery || taskDeepLinkRef.current === fromQuery) return;
    taskDeepLinkRef.current = fromQuery;
    setPeek({ mode: "task", id: fromQuery });
  }, [searchParams]);

  function changeView(next: TasksView) {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      /* Private Mode o. Ä. — Ansicht bleibt für diese Sitzung gewählt. */
    }
  }

  // Ohne vorbelegten Bezug fiele eine hier angelegte Aufgabe sofort aus der Liste.
  const createDefaults = useMemo(() => {
    if (!scopedToLinkedEntity || !scope) return undefined;
    return {
      linkedEntityType: scope.linkedEntityType,
      linkedEntityId: scope.linkedEntityId,
    };
  }, [scopedToLinkedEntity, scope]);

  const taskColumnDefs = useMemo(() => {
    const col = (
      id: TaskBrowseColumnId,
      label: string,
      hideable?: false,
    ): ListBrowseColumnDef<TaskBrowseColumnId> => ({
      id,
      defaultWidth: TASKS_LIST_COL_WIDTHS[id],
      minWidth: TASKS_LIST_COL_MIN_WIDTHS[id],
      label,
      ...(hideable === false ? { hideable: false as const } : {}),
    });

    return [
      col("id", t("common.id")),
      col("name", t("common.name"), false),
      col("priority", t("dashboard.tasks.form.priority")),
      col("assignee", t("dashboard.tasks.assignee")),
      col("start", t("dashboard.tasks.form.startDate")),
      col("due", t("dashboard.tasks.due")),
      // Im Projektkontext trägt die Bezugsspalte in jeder Zeile denselben Wert.
      ...(scopedToLinkedEntity ? [] : [col("linked", t("dashboard.tasks.table.linked"))]),
      col("status", t("common.status")),
      col("tags", t("dashboard.tasks.table.tags")),
      col("files", t("dashboard.tasks.table.files")),
    ];
  }, [t, scopedToLinkedEntity]);

  const tableLayout = useListBrowseTableLayout({
    // Eigener Speicher je Kontext — sonst wirkte das Ausblenden einer Spalte
    // auf der Projektseite auch auf die Hauptliste.
    storageKey: scope?.collectionId
      ? `easy-erp:tasks-list:collection:${scope.collectionId}`
      : scope?.linkedEntityType
        ? `easy-erp:tasks-list:${scope.linkedEntityType}`
        : "easy-erp:tasks-list",
    columns: taskColumnDefs,
  });

  const matchingWithoutStatus = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = tasks;
    if (q) {
      rows = rows.filter((task) => {
        const view = taskViewById[task.id];
        return [
          task.title,
          task.description,
          task.id,
          task.linkedEntityLabel,
          view?.title,
        ].some((field) => field?.toLowerCase().includes(q));
      });
    }
    if (filters.priority) rows = rows.filter((task) => task.priority === filters.priority);
    if (filters.assignee) {
      rows = rows.filter((task) =>
        filters.assignee === UNASSIGNED_FILTER
          ? !task.assigneeUserId
          : task.assigneeUserId === filters.assignee,
      );
    }
    return rows.filter((task) => taskMatchesTagFilters(task.tags, tagFilters));
  }, [tasks, taskViewById, query, filters.priority, filters.assignee, tagFilters]);

  const statusCounts = useMemo(
    () => countTasksByStatus(matchingWithoutStatus, statuses),
    [matchingWithoutStatus, statuses],
  );

  const filterOptions = useMemo(
    () => ({
      priority: [
        { value: "", label: t("common.all") },
        ...TASK_PRIORITY_VALUES.map((p) => ({
          value: p,
          label: t(`dashboard.tasks.priority.${p}`),
        })),
      ],
      status: withFilterCounts(
        [
          { value: "", label: t("common.all") },
          ...statuses.map((row) => ({
            value: row.statusKey,
            label: displayTaskStatusLabel(row.statusKey, statuses, t),
          })),
        ],
        statusCounts,
        matchingWithoutStatus.length,
      ),
      assignee: [
        { value: "", label: t("common.all") },
        { value: UNASSIGNED_FILTER, label: t("dashboard.tasks.unassigned") },
        ...assigneeOptions.map((o) => ({ value: o.userId, label: o.displayName })),
      ],
    }),
    [t, assigneeOptions, statuses, statusCounts, matchingWithoutStatus.length],
  );

  const filtered = useMemo(() => {
    let rows = matchingWithoutStatus;
    // Im Kanban sind die Spalten der Status — ein zusätzlicher Statusfilter würde
    // nur Spalten leeren. Er bleibt gesetzt und greift beim Wechsel wieder.
    if (filters.status && displayView !== "kanban") {
      rows = rows.filter((task) => task.status === filters.status);
    }
    if (sort.key) {
      const key = sort.key;
      const dir = sort.order === "desc" ? -1 : 1;
      rows = [...rows].sort((a, b) => {
        let cmp = 0;
        if (key === "id") {
          cmp = a.id.localeCompare(b.id);
        } else if (key === "name") {
          cmp = (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base" });
        } else {
          cmp = (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
        }
        return cmp * dir;
      });
    }
    return rows;
  }, [matchingWithoutStatus, filters.status, sort, displayView]);

  const collectionKpi = useMemo(
    () => summarizeTasksForKanban(filtered, new Date().toISOString().slice(0, 10), statuses),
    [filtered, statuses],
  );

  const structuredFiltersActive = Boolean(
    filters.priority ||
      filters.assignee ||
      tagFilters.length > 0 ||
      (displayView !== "kanban" && filters.status) ||
      (displayView === "list" && sort.key),
  );
  const browseFiltersActive = structuredFiltersActive || query.trim() !== "";

  const resetBrowseFilters = () => {
    clearListSearchQuery();
    setFilters({ priority: "", assignee: "", status: "" });
    setTagFilters([]);
    setSort({ key: null, order: "asc" });
  };

  const canEditTask = (task: TenantTaskFormInitial) =>
    canEditTenantTask(task, currentUserId, canAssignToOthers);

  const patchErrorMessage = useCallback(
    (error: string) => {
      if (error === "tag_too_long") return t("dashboard.tasks.errors.tagTooLong");
      if (error === "tag_limit") return t("dashboard.tasks.errors.tagLimit");
      if (error === "assignee_forbidden") return t("dashboard.tasks.errors.assigneeForbidden");
      return t("dashboard.tasks.errors.generic");
    },
    [t],
  );

  const fileLinkErrorMessage = useCallback(
    (error: string) => {
      if (error === "file_link_limit") return t("dashboard.tasks.errors.fileLinkLimit");
      if (error === "folder_not_allowed") return t("dashboard.tasks.errors.folderNotAllowed");
      return t("dashboard.tasks.errors.generic");
    },
    [t],
  );

  const handleFileSummaryChange = useCallback(
    (taskId: string, summary: TaskFileCellSummary) => {
      queryClient.setQueryData<Record<string, TaskFileCellSummary>>(
        fileSummariesQueryKey,
        (prev) => ({ ...(prev ?? {}), [taskId]: summary }),
      );
    },
    [fileSummariesQueryKey, queryClient],
  );

  const handleTaskMutated = useCallback(
    (task: TenantTask) => {
      queryClient.setQueryData<TenantTask[]>(listKey, (prev) => {
        if (!prev) return [task];
        if (!prev.some((item) => item.id === task.id)) return [task, ...prev];
        return prev.map((item) => (item.id === task.id ? task : item));
      });
    },
    [listKey, queryClient],
  );

  const handlePatchTask = useCallback(
    async (taskId: string, patch: TenantTaskCellPatch): Promise<CellCommitResult> => {
      const result = await patchTenantTaskCell(taskId, patch);
      if (!result.ok) {
        appToast.error(patchErrorMessage(result.error));
        return { ok: false, error: result.error };
      }
      handleTaskMutated(result.task);
      return { ok: true };
    },
    [handleTaskMutated, patchErrorMessage],
  );

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const scopeForLoad = scope
        ? {
            ...(scope.linkedEntityType && scope.linkedEntityId
              ? {
                  linkedEntityType: scope.linkedEntityType,
                  linkedEntityId: scope.linkedEntityId,
                }
              : {}),
            ...(scope.collectionId ? { collectionId: scope.collectionId } : {}),
          }
        : undefined;
      const result = await loadMoreTasks(tasks.length, scopeForLoad);
      if (!result.ok) {
        appToast.error(t("dashboard.tasks.errors.generic"));
        return;
      }
      queryClient.setQueryData<TenantTask[]>(listKey, (prev) =>
        appendTasksPage(prev ?? tasks, result.tasks),
      );
      queryClient.setQueryData<boolean>(hasMoreKey, result.hasMore);
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, hasMoreKey, listKey, loadingMore, queryClient, scope, t, tasks]);

  const showLoadMore = hasMore;

  const replaceTaskQuery = useCallback(
    (taskId: string | null) => {
      router.replace(withSearchParam(pathname, searchParams.toString(), "task", taskId), {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  const openPeek = useCallback(
    (task: { id: string }) => {
      setPeek({ mode: "task", id: task.id });
      taskDeepLinkRef.current = task.id;
      replaceTaskQuery(task.id);
    },
    [replaceTaskQuery],
  );

  const closePeek = useCallback(() => {
    setPeek({ mode: "closed" });
    taskDeepLinkRef.current = null;
    replaceTaskQuery(null);
  }, [replaceTaskQuery]);

  const openDraft = useCallback((status?: TenantTaskStatus) => {
    setPeek(status ? { mode: "draft", status } : { mode: "draft" });
    taskDeepLinkRef.current = null;
    replaceTaskQuery(null);
  }, [replaceTaskQuery]);

  const handleOpenedTask = useCallback(
    (id: string) => {
      setPeek({ mode: "task", id });
      taskDeepLinkRef.current = id;
      replaceTaskQuery(id);
    },
    [replaceTaskQuery],
  );

  const taskViewTools = (
    <>
      {isMobile ? null : (
        <ButtonGroup>
          <Button
            type="button"
            size="sm"
            className={tapRow}
            variant={view === "list" ? "default" : "outline"}
            aria-pressed={view === "list"}
            onClick={() => changeView("list")}
          >
            {t("dashboard.tasks.view.list")}
          </Button>
          <Button
            type="button"
            size="sm"
            className={tapRow}
            variant={view === "kanban" ? "default" : "outline"}
            aria-pressed={view === "kanban"}
            onClick={() => changeView("kanban")}
          >
            {t("dashboard.tasks.view.kanban")}
          </Button>
          <Button
            type="button"
            size="sm"
            className={tapRow}
            variant={view === "calendar" ? "default" : "outline"}
            aria-pressed={view === "calendar"}
            onClick={() => changeView("calendar")}
          >
            {t("dashboard.tasks.view.calendar")}
          </Button>
        </ButtonGroup>
      )}
      <ListBrowseFiltersPopover
        title={t("common.filter")}
        filtersActive={Boolean(filters.priority || filters.assignee || filters.status)}
        fields={[
          {
            id: "priority",
            label: t("dashboard.tasks.form.priority"),
            value: filters.priority,
            onChange: (value) => setFilters((prev) => ({ ...prev, priority: value })),
            options: filterOptions.priority,
          },
          {
            id: "assignee",
            label: t("dashboard.tasks.assignee"),
            value: filters.assignee,
            onChange: (value) => setFilters((prev) => ({ ...prev, assignee: value })),
            options: filterOptions.assignee,
          },
          {
            id: "status",
            label: t("common.status"),
            value: filters.status,
            onChange: (value) => setFilters((prev) => ({ ...prev, status: value })),
            options: filterOptions.status,
          },
        ]}
      />
      {displayView === "list" ? (
        <ListTableColumnVisibility
          columns={tableLayout.toggleableColumns}
          visibility={tableLayout.visibility}
          onVisibilityChange={(id, visible) =>
            tableLayout.setColumnVisible(id as TaskBrowseColumnId, visible)
          }
        />
      ) : null}
    </>
  );

  return (
    <ListBrowsePageFrame lockShellScroll={!scope?.collectionId}>
      {collectionScoped ? (
        <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="collection-tasks-kpi">
          <h2
            id="collection-tasks-kpi"
            className="text-sm font-semibold text-[var(--shell-text-primary)]"
          >
            {t("dashboard.tasks.kanban.kpiStripTitle")}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <BoardKpiCard
              label={t("dashboard.tasks.kanban.kpiOpen")}
              value={String(collectionKpi.open)}
              icon={ListChecks}
            />
            <BoardKpiCard
              label={t("dashboard.tasks.kanban.kpiOverdue")}
              value={String(collectionKpi.overdue)}
              icon={AlarmClock}
              tone={collectionKpi.overdue > 0 ? "warning" : "default"}
            />
            <BoardKpiCard
              label={t("dashboard.tasks.kanban.kpiBlocked")}
              value={String(collectionKpi.blocked)}
              icon={HelpCircle}
              tone={collectionKpi.blocked > 0 ? "warning" : "default"}
            />
          </div>
        </section>
      ) : null}
      {inFolderRow ? (
        <ProjectDetailFolderToolbar>{taskViewTools}</ProjectDetailFolderToolbar>
      ) : (
        <ListBrowsePageHeader
          placement={scope?.collectionId ? "content" : "header"}
          showTitle={!scope?.collectionId}
          title={scope?.title ?? t("dashboard.tasks.pageTitle")}
          searchId="tasks-list-search"
          searchValue={query}
          onSearchChange={() => {}}
          searchPlaceholder={t("dashboard.tasks.searchPlaceholder")}
          collapsibleSearch
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          toolbarEnd={taskViewTools}
        />
      )}

      <TaskPeekSheet
        state={peek}
        onClose={closePeek}
        onOpenedTask={handleOpenedTask}
        task={peek.mode === "task" ? taskViewById[peek.id] ?? null : null}
        assigneeOptions={assigneeOptions}
        linkOptions={linkOptions}
        currentUserId={currentUserId}
        canAssignToOthers={canAssignToOthers}
        canEdit={
          peek.mode === "draft"
            ? canCreate
            : peek.mode === "task"
              ? Boolean(taskViewById[peek.id] && canEditTask(taskViewById[peek.id]!))
              : false
        }
        lockLink={scopedToLinkedEntity}
        createDefaults={createDefaults}
        tagSuggestions={tagSuggestions}
        statuses={statuses}
        statusCounts={statusCounts}
        onTaskMutated={handleTaskMutated}
        onCreated={async (id) => {
          await onTaskCreated?.(id);
          router.refresh();
        }}
      />

      {displayView === "list" ? (
        <ListBrowseTableSlot className={scopedToLinkedEntity ? "-mx-4" : undefined}>
          <TasksBrowseTable
            tasks={filtered}
            taskViewById={taskViewById}
            assigneeOptions={assigneeOptions}
            linkOptions={linkOptions}
            tagSuggestions={tagSuggestions}
            fileSummariesByTaskId={fileSummariesByTaskId}
            onFileSummaryChange={handleFileSummaryChange}
            fileLinkErrorMessage={fileLinkErrorMessage}
            currentUserId={currentUserId}
            canAssignToOthers={canAssignToOthers}
            emptyMessage={t("dashboard.tasks.empty")}
            onOpenPeek={openPeek}
            canEditTask={canEditTask}
            onPatchTask={handlePatchTask}
            onUnlinkTask={onUnlinkTask}
            layout={tableLayout}
            sort={sort}
            onSort={(key, order) => setSort({ key, order })}
            onClearSort={() => setSort({ key: null, order: "asc" })}
            filters={filters}
            filterOptions={filterOptions}
            onFilterChange={(key, value) => setFilters((prev) => ({ ...prev, [key]: value }))}
            statuses={statuses}
            statusCounts={statusCounts}
            tagFilters={tagFilters}
            onTagFiltersChange={setTagFilters}
            showQuickRow={displayView === "list" && !isMobile && canCreate}
            shellClassName={scopedToLinkedEntity ? APP_TABLE_SHELL_INSET_CLASS : undefined}
            onQuickCreate={async (title) => {
              const result = await createTaskFromDialog({
                title,
                ...(createDefaults ?? {}),
              });
              if (!result.ok) {
                appToast.error(t("dashboard.tasks.errors.generic"));
                return;
              }
              handleTaskMutated(result.task);
              await onTaskCreated?.(result.task.id);
              router.refresh();
            }}
          />
        </ListBrowseTableSlot>
      ) : displayView === "calendar" ? (
        <TasksCalendarView
          tasks={filtered}
          month={calendarMonth}
          onMonthChange={setCalendarMonth}
          onOpenTask={(taskId) => {
            openPeek({ id: taskId });
          }}
        />
      ) : (
        <TasksKanbanBoard
          tasks={filtered}
          assigneeOptions={assigneeOptions}
          canEditTask={(task) => canEditTenantTask(task, currentUserId, canAssignToOthers)}
          showLink={!scopedToLinkedEntity}
          showKpi={!collectionScoped}
          onOpen={openPeek}
          onEdit={openPeek}
          onNewInStatus={
            canCreate
              ? (status) => {
                  openDraft(status);
                }
              : () => {}
          }
          statuses={statuses}
          canManageStatuses={canManageStatuses}
          onRenameStatus={async (statusKey, label) => {
            const result = await renameTenantTaskStatus(statusKey, label);
            if (!result.ok) {
              appToast.error(t("saveState.feedback.saveFailed"));
              return;
            }
            router.refresh();
          }}
        />
      )}

      {showLoadMore ? (
        <div className="flex shrink-0 flex-col items-center gap-2 py-2">
          <p className="text-xs text-muted-foreground">{t("dashboard.tasks.hasMore")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={tapRow}
            disabled={loadingMore}
            onClick={() => void handleLoadMore()}
          >
            {loadingMore ? t("common.loading") : t("dashboard.tasks.loadMore")}
          </Button>
        </div>
      ) : null}

      <p className="shrink-0 text-xs text-muted-foreground">
        {filtered.length} / {tasks.length}
      </p>
    </ListBrowsePageFrame>
  );
}
