import type { SupabaseClient } from "@supabase/supabase-js";
import type { ListTenantTasksOptions } from "./tenant-tasks-service";
import { activeStatusKeys } from "./tenant-task-status-catalog";
import { ensureAndLoadTenantTaskStatuses } from "./tenant-task-statuses-service";
import {
  mapTenantTaskRow,
  type TenantTask,
  type TenantTaskRow,
} from "./tenant-tasks-types";

export const TASKS_LIST_PAGE_SIZE = 200;

export type ListTenantTasksPage = {
  tasks: TenantTask[];
  hasMore: boolean;
};

export function sliceTasksPage<T>(rows: T[], limit: number): { rows: T[]; hasMore: boolean } {
  const hasMore = rows.length > limit;
  return { rows: rows.slice(0, limit), hasMore };
}

export function appendTasksPage(existing: TenantTask[], incoming: TenantTask[]): TenantTask[] {
  const seen = new Set(existing.map((t) => t.id));
  return [...existing, ...incoming.filter((t) => !seen.has(t.id))];
}

function mapRows(data: unknown): TenantTask[] {
  return ((data ?? []) as TenantTaskRow[]).map(mapTenantTaskRow);
}

export async function listTenantTasksPage(
  supabase: SupabaseClient,
  tenantId: string,
  options: ListTenantTasksOptions & { offset?: number } = {},
): Promise<ListTenantTasksPage> {
  const limit = options.limit ?? TASKS_LIST_PAGE_SIZE;
  const offset = options.offset ?? 0;

  let collectionTaskIds: string[] | null = null;
  if (options.collectionId) {
    const { data: items, error: itemsError } = await supabase
      .from("work_collection_items")
      .select("item_id")
      .eq("collection_id", options.collectionId)
      .eq("item_type", "task");

    if (itemsError) return { tasks: [], hasMore: false };

    collectionTaskIds = (items ?? []).map((row) => (row as { item_id: string }).item_id);
    if (collectionTaskIds.length === 0) {
      return { tasks: [], hasMore: false };
    }
  }

  let query = supabase
    .from("tenant_tasks")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit);

  if (collectionTaskIds) {
    query = query.in("id", collectionTaskIds);
  }

  if (options.status === "open_and_overdue") {
    const catalog = await ensureAndLoadTenantTaskStatuses(supabase, tenantId);
    query = query.in("status", activeStatusKeys(catalog));
  } else if (options.status) {
    query = query.eq("status", options.status);
  }

  if (options.linkedEntityType) {
    query = query.eq("linked_entity_type", options.linkedEntityType);
  }
  if (options.linkedEntityId) {
    query = query.eq("linked_entity_id", options.linkedEntityId);
  }

  if (options.assigneeUserId) {
    query = query.eq("assignee_user_id", options.assigneeUserId);
  }
  if (options.createdBy) {
    query = query.eq("created_by", options.createdBy);
  }
  if (options.involvingUserId) {
    query = query.or(
      `created_by.eq.${options.involvingUserId},assignee_user_id.eq.${options.involvingUserId}`,
    );
  }

  const { data, error } = await query;
  if (error) return { tasks: [], hasMore: false };

  const { rows, hasMore } = sliceTasksPage(mapRows(data), limit);
  return { tasks: rows, hasMore };
}
