import { NextResponse } from "next/server";
import { getAiTaskById, updateAiTask } from "@/lib/ai/ai-tasks-service";
import { insertAiDraft } from "@/lib/ai/ai-drafts-service";
import { requireDocumentTaskAccess } from "@/lib/ai/document-task-guards.server";
import { confirmDocumentTask } from "@/lib/ai/document-task-confirm.server";
import {
  CHAIN_NEXT_TASK,
  DOCUMENT_TASK_TYPE_LABELS,
} from "@/lib/ai/document-task-types";
import { documentEntityType } from "@/lib/ai/document-task-preview";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: Request, context: RouteContext) {
  const guard = await requireDocumentTaskAccess(true);
  if (!guard.ok) {
    return NextResponse.json({ ok: false, error: guard.code, message: guard.message }, { status: guard.status });
  }

  const { id: taskId } = await context.params;
  const task = await getAiTaskById(guard.supabase, taskId);
  if (!task) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  if (task.status !== "confirming" && task.status !== "collecting") {
    return NextResponse.json({ ok: false, error: "invalid_status" }, { status: 409 });
  }

  await updateAiTask(guard.supabase, taskId, { status: "creating" });

  const result = await confirmDocumentTask(guard.supabase, task);
  if (!result.ok) {
    await updateAiTask(guard.supabase, taskId, { status: "failed", lastError: result.error });
    return NextResponse.json({ ok: false, error: result.error }, { status: 422 });
  }

  const nextType = CHAIN_NEXT_TASK[task.task_type];
  const typeLabel = DOCUMENT_TASK_TYPE_LABELS[task.task_type];

  await updateAiTask(guard.supabase, taskId, {
    status: "completed",
    resultEntityType: documentEntityType(task.task_type),
    resultEntityId: result.entityId,
    lastError: null,
  });

  void insertAiDraft(guard.supabase, {
    tenantId: task.tenant_id,
    scope: "document_task",
    entityId: result.entityId,
    inputSnapshot: { taskId, slots: task.slots, resolved: task.resolved_entities },
    output: `${typeLabel} ${result.entityId} als Entwurf angelegt.`,
    model: null,
    createdBy: guard.userId,
  });

  return NextResponse.json({
    ok: true,
    taskId,
    status: "completed",
    taskType: task.task_type,
    assistantMessage: `${typeLabel} wurde als Entwurf angelegt.`,
    entityId: result.entityId,
    href: result.href,
    continuation: nextType
      ? {
          nextTaskType: nextType,
          parentTaskId: taskId,
          label:
            task.task_type === "offer"
              ? "Auftrag aus diesem Angebot erstellen?"
              : task.task_type === "order"
                ? "Rechnung aus diesem Auftrag erstellen?"
                : "Gutschrift zu dieser Rechnung erstellen?",
        }
      : null,
    taskPayload: {
      kind: "task_completed",
      entityType: documentEntityType(task.task_type),
      entityId: result.entityId,
      href: result.href,
    },
  });
}
