"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { Routes } from "@/lib/routes";
import type { CellCommitResult } from "@/components/browse/commit-editable-value";
import {
  canEditTenantTask,
  loadTasksAssignmentContext,
} from "@/lib/tasks/tenant-tasks-assignment-policy";
import { getTenantTaskById } from "@/lib/tasks/tenant-tasks-service";
import { ensureAndLoadTenantTaskStatuses } from "@/lib/tasks/tenant-task-statuses-service";
import { isActiveTenantTaskStatus } from "@/lib/tasks/tenant-tasks-types";
import {
  addTenantTaskFileLink,
  listTaskFileSummaries,
  listTenantTaskFileLinks,
  removeTenantTaskFileLink,
  type AddTenantTaskFileLinkInput,
  type TaskFileCellSummary,
} from "@/lib/tasks/tenant-task-file-links";

function revalidateTaskPaths() {
  revalidatePath(Routes.dashboard);
  revalidatePath(Routes.tasks.root);
}

async function requireMutableTaskContext(taskId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" };

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false as const, error: "no_tenant" };

  const task = await getTenantTaskById(supabase, tenantId, taskId);
  if (!task) return { ok: false as const, error: "not_found" };

  const assignmentCtx = await loadTasksAssignmentContext(supabase, tenantId);
  if (!canEditTenantTask(task, user.id, assignmentCtx.canAssignToOthers)) {
    return { ok: false as const, error: "forbidden" };
  }
  const catalog = await ensureAndLoadTenantTaskStatuses(supabase, tenantId);
  if (!isActiveTenantTaskStatus(task.status, catalog)) {
    return { ok: false as const, error: "read_only" };
  }

  return { ok: true as const, supabase, user, tenantId, task };
}

export async function addTaskFileLinkAction(
  input: AddTenantTaskFileLinkInput,
): Promise<CellCommitResult> {
  const ctx = await requireMutableTaskContext(input.taskId);
  if (!ctx.ok) return ctx;

  const links = await listTenantTaskFileLinks(ctx.supabase, ctx.tenantId, input.taskId);
  const result = await addTenantTaskFileLink(
    ctx.supabase,
    {
      ...input,
      tenantId: ctx.tenantId,
      createdBy: ctx.user.id,
    },
    links.length,
  );

  if (!result.ok) return { ok: false, error: result.error };
  revalidateTaskPaths();
  return { ok: true };
}

export async function removeTaskFileLinkAction(
  taskId: string,
  linkId: string,
): Promise<CellCommitResult> {
  const ctx = await requireMutableTaskContext(taskId);
  if (!ctx.ok) return ctx;

  const result = await removeTenantTaskFileLink(ctx.supabase, ctx.tenantId, linkId);
  if (!result.ok) return { ok: false, error: result.error };
  revalidateTaskPaths();
  return { ok: true };
}

export async function reloadTaskFileSummary(taskId: string): Promise<TaskFileCellSummary | null> {
  const summaries = await reloadTaskFileSummaries([taskId]);
  return summaries[taskId] ?? null;
}

export async function reloadTaskFileSummaries(
  taskIds: string[],
): Promise<Record<string, TaskFileCellSummary>> {
  const supabase = await createClient();
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return {};
  return listTaskFileSummaries(supabase, tenantId, taskIds);
}

export async function listProjectDocumentsForTaskLink(
  projectId: string,
): Promise<
  { ok: true; documents: { id: string; title: string }[] } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const { data, error } = await supabase
    .from("project_documents")
    .select("id, title")
    .eq("project_id", projectId)
    .order("title", { ascending: true });

  if (error) return { ok: false, error: error.message };
  return { ok: true, documents: (data ?? []) as { id: string; title: string }[] };
}