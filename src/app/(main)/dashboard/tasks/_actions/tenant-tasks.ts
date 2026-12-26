"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { Routes } from "@/lib/routes";
import {
  loadTasksAssignmentContext,
  validateTaskAssigneeForActor,
} from "@/lib/tasks/tenant-tasks-assignment-policy";
import { notifyTaskAssigned } from "@/lib/notifications/notify-task-assigned";
import {
  assignTenantTask,
  createTenantTask,
  updateTenantTask,
  updateTenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-service";
import {
  assertStatusInCatalog,
  firstActiveStatusKey,
} from "@/lib/tasks/tenant-task-status-catalog";
import { ensureAndLoadTenantTaskStatuses } from "@/lib/tasks/tenant-task-statuses-service";
import {
  type TenantTask,
  type TenantTaskLinkType,
  type TenantTaskPriority,
  type TenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-types";

export type TenantTaskCellPatch = {
  status?: TenantTaskStatus;
  priority?: TenantTaskPriority;
  startDate?: string | null;
  dueDate?: string | null;
  assigneeUserId?: string | null;
  linkedEntityType?: TenantTaskLinkType | "" | null;
  linkedEntityId?: string | null;
  linkedEntityLabel?: string | null;
  tags?: string[];
};

async function requireUserAndTenant() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" };
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false as const, error: "no_tenant" };
  return { ok: true as const, supabase, user, tenantId };
}

function revalidateTaskPaths() {
  revalidatePath(Routes.dashboard);
  revalidatePath(Routes.tasks.root);
}

type TaskInput = {
  title: string;
  description?: string | null;
  priority?: TenantTaskPriority;
  startDate?: string | null;
  dueDate?: string | null;
  assigneeUserId?: string | null;
  linkedEntityType?: TenantTaskLinkType | "" | null;
  linkedEntityId?: string | null;
  linkedEntityLabel?: string | null;
  status?: TenantTaskStatus;
};

export async function createDashboardTask(formData: FormData) {
  const ctx = await requireUserAndTenant();
  if (!ctx.ok) return ctx;

  const title = String(formData.get("title") ?? "");
  const description = String(formData.get("description") ?? "") || null;
  const priority = (String(formData.get("priority") ?? "normal") || "normal") as TenantTaskPriority;
  const startDate = String(formData.get("start_date") ?? "") || null;
  const dueDate = String(formData.get("due_date") ?? "") || null;
  const assigneeRaw = String(formData.get("assignee_user_id") ?? "");
  const assigneeUserId = assigneeRaw.trim() || null;

  const assignmentCtx = await loadTasksAssignmentContext(ctx.supabase, ctx.tenantId);
  const assigneeCheck = validateTaskAssigneeForActor(
    assigneeUserId,
    ctx.user.id,
    assignmentCtx.canAssignToOthers,
  );
  if (!assigneeCheck.ok) return { ok: false as const, error: assigneeCheck.error };

  const linkType = String(formData.get("linked_entity_type") ?? "") as TenantTaskLinkType | "";
  const linkId = String(formData.get("linked_entity_id") ?? "") || null;
  const linkLabel = String(formData.get("linked_entity_label") ?? "") || null;

  const result = await createTenantTask(ctx.supabase, {
    tenantId: ctx.tenantId,
    createdBy: ctx.user.id,
    title,
    description,
    priority,
    startDate,
    dueDate,
    assigneeUserId,
    linkedEntityType: linkType,
    linkedEntityId: linkId,
    linkedEntityLabel: linkLabel,
  });

  if (!result.ok) return result;

  await notifyTaskAssigned({
    tenantId: ctx.tenantId,
    actorUserId: ctx.user.id,
    taskId: result.task.id,
    taskTitle: result.task.title,
    nextAssigneeUserId: result.task.assigneeUserId,
  });

  revalidateTaskPaths();
  return { ok: true as const, taskId: result.task.id };
}

export async function createTaskFromDialog(input: TaskInput) {
  const ctx = await requireUserAndTenant();
  if (!ctx.ok) return ctx;

  const assignmentCtx = await loadTasksAssignmentContext(ctx.supabase, ctx.tenantId);
  const assigneeCheck = validateTaskAssigneeForActor(
    input.assigneeUserId,
    ctx.user.id,
    assignmentCtx.canAssignToOthers,
  );
  if (!assigneeCheck.ok) return { ok: false as const, error: assigneeCheck.error };

  const result = await createTenantTask(ctx.supabase, {
    tenantId: ctx.tenantId,
    createdBy: ctx.user.id,
    ...input,
  });

  if (!result.ok) return result;

  await notifyTaskAssigned({
    tenantId: ctx.tenantId,
    actorUserId: ctx.user.id,
    taskId: result.task.id,
    taskTitle: result.task.title,
    nextAssigneeUserId: result.task.assigneeUserId,
  });

  revalidateTaskPaths();
  return { ok: true as const, task: result.task };
}

export async function updateTaskFromDialog(
  taskId: string,
  input: TaskInput & { status?: TenantTaskStatus },
) {
  const ctx = await requireUserAndTenant();
  if (!ctx.ok) return ctx;
  if (!taskId) return { ok: false as const, error: "missing_id" };

  const assignmentCtx = await loadTasksAssignmentContext(ctx.supabase, ctx.tenantId);
  if (input.assigneeUserId !== undefined) {
    const assigneeCheck = validateTaskAssigneeForActor(
      input.assigneeUserId,
      ctx.user.id,
      assignmentCtx.canAssignToOthers,
    );
    if (!assigneeCheck.ok) return { ok: false as const, error: assigneeCheck.error };
  }

  let previousAssigneeUserId: string | null | undefined;
  if (input.assigneeUserId !== undefined) {
    const { data: existing } = await ctx.supabase
      .from("tenant_tasks")
      .select("assignee_user_id")
      .eq("id", taskId)
      .maybeSingle();
    previousAssigneeUserId = (existing?.assignee_user_id as string | null | undefined) ?? null;
  }

  const result = await updateTenantTask(ctx.supabase, taskId, input);
  if (!result.ok) return result;

  if (input.assigneeUserId !== undefined) {
    await notifyTaskAssigned({
      tenantId: ctx.tenantId,
      actorUserId: ctx.user.id,
      taskId: result.task.id,
      taskTitle: result.task.title,
      previousAssigneeUserId,
      nextAssigneeUserId: result.task.assigneeUserId,
    });
  }

  revalidateTaskPaths();
  return { ok: true as const, task: result.task };
}

export async function patchTenantTaskCell(
  taskId: string,
  patch: TenantTaskCellPatch,
): Promise<{ ok: true; task: TenantTask } | { ok: false; error: string }> {
  const ctx = await requireUserAndTenant();
  if (!ctx.ok) return ctx;
  if (!taskId) return { ok: false as const, error: "missing_id" };

  const assignmentCtx = await loadTasksAssignmentContext(ctx.supabase, ctx.tenantId);
  if (patch.assigneeUserId !== undefined) {
    const assigneeCheck = validateTaskAssigneeForActor(
      patch.assigneeUserId,
      ctx.user.id,
      assignmentCtx.canAssignToOthers,
    );
    if (!assigneeCheck.ok) return { ok: false as const, error: assigneeCheck.error };
  }

  let previousAssigneeUserId: string | null | undefined;
  if (patch.assigneeUserId !== undefined) {
    const { data: existing } = await ctx.supabase
      .from("tenant_tasks")
      .select("assignee_user_id")
      .eq("id", taskId)
      .maybeSingle();
    previousAssigneeUserId = (existing?.assignee_user_id as string | null | undefined) ?? null;
  }

  const result = await updateTenantTask(ctx.supabase, taskId, patch);
  if (!result.ok) return result;

  if (patch.assigneeUserId !== undefined) {
    await notifyTaskAssigned({
      tenantId: ctx.tenantId,
      actorUserId: ctx.user.id,
      taskId: result.task.id,
      taskTitle: result.task.title,
      previousAssigneeUserId,
      nextAssigneeUserId: result.task.assigneeUserId,
    });
  }

  revalidateTaskPaths();
  return { ok: true as const, task: result.task };
}

export async function completeDashboardTask(taskId: string) {
  const ctx = await requireUserAndTenant();
  if (!ctx.ok) return ctx;
  if (!taskId) return { ok: false as const, error: "missing_id" };

  const result = await updateTenantTaskStatus(ctx.supabase, taskId, "done");
  if (!result.ok) return result;

  revalidateTaskPaths();
  return { ok: true as const };
}

export async function reopenDashboardTask(taskId: string) {
  const ctx = await requireUserAndTenant();
  if (!ctx.ok) return ctx;
  if (!taskId) return { ok: false as const, error: "missing_id" };

  const catalog = await ensureAndLoadTenantTaskStatuses(ctx.supabase, ctx.tenantId);
  const statusKey = firstActiveStatusKey(catalog);
  if (!statusKey) return { ok: false as const, error: "no_active_status" };

  const result = await updateTenantTaskStatus(ctx.supabase, taskId, statusKey);
  if (!result.ok) return result;

  revalidateTaskPaths();
  return { ok: true as const };
}

/** Statuswechsel per Drag & Drop im Kanban. Schreibrecht setzt die RLS-Policy durch. */
export async function setDashboardTaskStatus(taskId: string, status: string) {
  const ctx = await requireUserAndTenant();
  if (!ctx.ok) return ctx;
  if (!taskId) return { ok: false as const, error: "missing_id" };

  const catalog = await ensureAndLoadTenantTaskStatuses(ctx.supabase, ctx.tenantId);
  if (!assertStatusInCatalog(status, catalog)) {
    return { ok: false as const, error: "invalid_status" };
  }

  const result = await updateTenantTaskStatus(ctx.supabase, taskId, status);
  if (!result.ok) return result;

  revalidateTaskPaths();
  return { ok: true as const };
}

/** Prioritätswechsel per Kontextmenü. Schreibrecht setzt die RLS-Policy durch. */
export async function setDashboardTaskPriority(taskId: string, priority: string) {
  const ctx = await requireUserAndTenant();
  if (!ctx.ok) return ctx;
  if (!taskId) return { ok: false as const, error: "missing_id" };
  if (priority !== "low" && priority !== "normal" && priority !== "high") {
    return { ok: false as const, error: "invalid_priority" };
  }

  const result = await updateTenantTask(ctx.supabase, taskId, { priority });
  if (!result.ok) return result;

  revalidateTaskPaths();
  return { ok: true as const };
}

export async function assignDashboardTask(taskId: string, assigneeUserId: string | null) {
  const ctx = await requireUserAndTenant();
  if (!ctx.ok) return ctx;
  if (!taskId) return { ok: false as const, error: "missing_id" };

  const assignmentCtx = await loadTasksAssignmentContext(ctx.supabase, ctx.tenantId);
  const assigneeCheck = validateTaskAssigneeForActor(
    assigneeUserId,
    ctx.user.id,
    assignmentCtx.canAssignToOthers,
  );
  if (!assigneeCheck.ok) return { ok: false as const, error: assigneeCheck.error };

  const { data: existing } = await ctx.supabase
    .from("tenant_tasks")
    .select("assignee_user_id, title")
    .eq("id", taskId)
    .maybeSingle();

  const result = await assignTenantTask(ctx.supabase, taskId, assigneeUserId);
  if (!result.ok) return result;

  await notifyTaskAssigned({
    tenantId: ctx.tenantId,
    actorUserId: ctx.user.id,
    taskId,
    taskTitle: String(existing?.title ?? ""),
    previousAssigneeUserId: (existing?.assignee_user_id as string | null | undefined) ?? null,
    nextAssigneeUserId: assigneeUserId,
  });

  revalidateTaskPaths();
  return { ok: true as const };
}
