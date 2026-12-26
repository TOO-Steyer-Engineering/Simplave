"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { canReadMailAccounts, writeMailAuditEvent } from "@/lib/mail/api-helpers";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import {
  loadTasksAssignmentContext,
  validateTaskAssigneeForActor,
} from "@/lib/tasks/tenant-tasks-assignment-policy";
import { createTenantTask } from "@/lib/tasks/tenant-tasks-service";
import type { TenantTaskPriority } from "@/lib/tasks/tenant-tasks-types";

/**
 * Aufgabe aus einer E-Mail. Die Aufgabe zeigt ueber
 * linked_entity_type = 'mail_message' zurueck auf die Nachricht; zusaetzlich
 * entsteht ein Mail-Entity-Link (entity_type 'task'), damit die E-Mail die
 * Aufgabe im Verknuepfungs-Panel zeigt.
 */

export type CreateTaskFromMailInput = {
  messageId: string;
  title: string;
  description?: string | null;
  priority?: TenantTaskPriority;
  dueDate?: string | null;
  assigneeUserId?: string | null;
};

export async function createTaskFromMailMessage(input: CreateTaskFromMailInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" };

  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false as const, error: "no_tenant" };

  const canWriteMail = await hasAnyPermission(supabase, ["mail.write", "mail.manage"]);
  if (!canWriteMail && !(await canReadMailAccounts(supabase))) {
    return { ok: false as const, error: "forbidden" };
  }

  // RLS entscheidet ueber die Sichtbarkeit der Nachricht
  const { data: message } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("id, account_id, subject")
    .eq("id", input.messageId)
    .maybeSingle();
  if (!message) return { ok: false as const, error: "message_not_found" };

  const assignmentCtx = await loadTasksAssignmentContext(supabase, tenantId);
  const assigneeCheck = validateTaskAssigneeForActor(
    input.assigneeUserId ?? null,
    user.id,
    assignmentCtx.canAssignToOthers,
  );
  if (!assigneeCheck.ok) return { ok: false as const, error: assigneeCheck.error };

  const subject = (message as { subject: string | null }).subject?.trim() || "";
  const result = await createTenantTask(supabase, {
    tenantId,
    createdBy: user.id,
    title: input.title,
    description: input.description ?? null,
    priority: input.priority ?? "normal",
    dueDate: input.dueDate ?? null,
    assigneeUserId: input.assigneeUserId ?? null,
    linkedEntityType: "mail_message",
    linkedEntityId: input.messageId,
    linkedEntityLabel: subject || input.title.trim(),
  });
  if (!result.ok) return result;

  // Gegenrichtung: E-Mail zeigt die Aufgabe. Schlaegt das fehl, bleibt die
  // Aufgabe bestehen — sie traegt den Bezug bereits selbst.
  const { data: existingLinks } = await supabase
    .schema("mail")
    .from("email_entity_links")
    .select("id")
    .eq("message_id", input.messageId)
    .eq("link_role", "primary")
    .is("unlinked_at", null)
    .limit(1);

  await supabase.schema("mail").rpc("link_message", {
    p_message_id: input.messageId,
    p_entity_type: "task",
    p_entity_id: result.task.id,
    p_link_role: (existingLinks ?? []).length > 0 ? "secondary" : "primary",
    p_secondary_entities: [],
  });

  await writeMailAuditEvent(supabase, {
    tenantId,
    userId: user.id,
    eventType: "task_created",
    messageId: input.messageId,
    accountId: (message as { account_id: string }).account_id,
    payload: { taskId: result.task.id, title: result.task.title },
  });

  revalidatePath(Routes.tasks.root);
  revalidatePath(Routes.dashboard);
  return { ok: true as const, task: result.task };
}
