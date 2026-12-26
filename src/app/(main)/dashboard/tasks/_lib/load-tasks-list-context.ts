import type { SupabaseClient } from "@supabase/supabase-js";
import { TASKS_LIST_PAGE_SIZE, listTenantTasksPage } from "@/lib/tasks/list-tenant-tasks-page";
import {
  listTenantTaskAssigneeOptions,
  listTenantTaskLinkOptions,
  listTenantTaskTagSuggestions,
} from "@/lib/tasks/tenant-tasks-service";
import { loadTasksAssignmentContext } from "@/lib/tasks/tenant-tasks-assignment-policy";
import {
  mapTenantTaskToFormInitial,
  type TenantTask,
  type TenantTaskAssigneeOption,
  type TenantTaskFormInitial,
  type TenantTaskLinkOption,
} from "@/lib/tasks/tenant-tasks-types";
import type { TasksAssignmentPolicy } from "@/lib/tasks/tenant-tasks-assignment-policy";
import type { TenantTaskLinkType } from "@/lib/tasks/tenant-task-links";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import { ensureAndLoadTenantTaskStatuses } from "@/lib/tasks/tenant-task-statuses-service";
import type { TaskFileCellSummary } from "@/lib/tasks/tenant-task-file-links";
import { listTaskFileSummaries } from "@/lib/tasks/tenant-task-file-links";

export type TasksListContext = {
  tasks: TenantTask[];
  hasMore: boolean;
  taskViewById: Record<string, TenantTaskFormInitial>;
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  tagSuggestions: string[];
  fileSummariesByTaskId: Record<string, TaskFileCellSummary>;
  assignmentPolicy: TasksAssignmentPolicy;
  canAssignToOthers: boolean;
  statuses: TenantTaskStatusCatalogRow[];
  canManageStatuses: boolean;
};

export async function loadTasksListContext(
  supabase: SupabaseClient,
  tenantId: string,
  scope?: {
    linkedEntityType?: TenantTaskLinkType;
    linkedEntityId?: string;
    collectionId?: string;
  },
): Promise<TasksListContext> {
  const [taskPage, assigneeOptions, linkOptions, tagSuggestions, assignmentCtx, statuses, { data: isAdmin }] =
    await Promise.all([
    listTenantTasksPage(supabase, tenantId, { limit: TASKS_LIST_PAGE_SIZE, ...scope }),
    listTenantTaskAssigneeOptions(supabase, tenantId),
    listTenantTaskLinkOptions(supabase, tenantId),
    listTenantTaskTagSuggestions(supabase, tenantId),
    loadTasksAssignmentContext(supabase, tenantId),
    ensureAndLoadTenantTaskStatuses(supabase, tenantId),
    supabase.rpc("has_tenant_role", {
      role_codes: ["admin", "IT/Admin", "office"],
    }),
  ]);
  const tasks = taskPage.tasks;
  const taskIds = tasks.map((task) => task.id);

  const taskViewById: Record<string, TenantTaskFormInitial> = {};
  for (const task of tasks) {
    taskViewById[task.id] = mapTenantTaskToFormInitial(task);
  }

  const fileSummariesByTaskId = await listTaskFileSummaries(supabase, tenantId, taskIds);

  return {
    tasks,
    hasMore: taskPage.hasMore,
    taskViewById,
    assigneeOptions,
    linkOptions,
    tagSuggestions,
    fileSummariesByTaskId,
    assignmentPolicy: assignmentCtx.policy,
    canAssignToOthers: assignmentCtx.canAssignToOthers,
    statuses,
    canManageStatuses: Boolean(isAdmin),
  };
}
