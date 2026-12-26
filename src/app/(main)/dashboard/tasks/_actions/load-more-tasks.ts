"use server";

import { createClient } from "@/lib/database/server";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { listTenantTasksPage, TASKS_LIST_PAGE_SIZE } from "@/lib/tasks/list-tenant-tasks-page";
import type { TenantTaskLinkType } from "@/lib/tasks/tenant-task-links";
import type { TenantTask } from "@/lib/tasks/tenant-tasks-types";

export type LoadMoreTasksScope = {
  linkedEntityType?: TenantTaskLinkType;
  linkedEntityId?: string;
  collectionId?: string;
};

export async function loadMoreTasks(
  offset: number,
  scope?: LoadMoreTasksScope,
): Promise<
  { ok: true; tasks: TenantTask[]; hasMore: boolean } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const page = await listTenantTasksPage(supabase, tenantId, {
    limit: TASKS_LIST_PAGE_SIZE,
    offset,
    ...scope,
  });

  return { ok: true, tasks: page.tasks, hasMore: page.hasMore };
}
