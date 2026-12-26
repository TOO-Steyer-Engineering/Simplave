import { NextRequest, NextResponse } from "next/server";
import { requireDocumentTaskAccess } from "@/lib/ai/document-task-guards.server";
import {
  processDocumentTaskTurn,
  startContinuationTask,
  startOrRouteDocumentTask,
} from "@/lib/ai/document-task-orchestrator";
import type { DocumentTaskType } from "@/lib/ai/document-task-types";
import { updateAiTask } from "@/lib/ai/ai-tasks-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({ ok: false, error: code, message }, { status });
}

const TASK_TYPES = new Set<DocumentTaskType>(["offer", "order", "invoice", "credit_note"]);

export async function POST(req: NextRequest) {
  const guard = await requireDocumentTaskAccess(false);
  if (!guard.ok) return jsonError(guard.status, guard.code, guard.message);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "invalid_json", "Ungültiger JSON-Body.");
  }

  const chatSessionId =
    typeof (body as { chatSessionId?: unknown }).chatSessionId === "string"
      ? (body as { chatSessionId: string }).chatSessionId.trim()
      : "";
  const message =
    typeof (body as { message?: unknown }).message === "string"
      ? (body as { message: string }).message.trim()
      : "";
  const taskTypeRaw = (body as { taskType?: unknown }).taskType;
  const taskType =
    typeof taskTypeRaw === "string" && TASK_TYPES.has(taskTypeRaw as DocumentTaskType)
      ? (taskTypeRaw as DocumentTaskType)
      : undefined;
  const parentTaskId =
    typeof (body as { parentTaskId?: unknown }).parentTaskId === "string"
      ? (body as { parentTaskId: string }).parentTaskId.trim()
      : undefined;
  const seedEntitiesRaw = (body as { seedEntities?: unknown }).seedEntities;
  const seedEntities =
    seedEntitiesRaw && typeof seedEntitiesRaw === "object" && !Array.isArray(seedEntitiesRaw)
      ? (seedEntitiesRaw as import("@/lib/ai/document-task-types").ResolvedEntities)
      : undefined;
  const continuation =
    (body as { continuation?: unknown }).continuation === true ||
    (body as { action?: unknown }).action === "continuation";
  const parentForContinuation =
    typeof (body as { parentTaskId?: unknown }).parentTaskId === "string"
      ? (body as { parentTaskId: string }).parentTaskId
      : undefined;
  const nextTaskTypeRaw = (body as { nextTaskType?: unknown }).nextTaskType;
  const nextTaskType =
    typeof nextTaskTypeRaw === "string" && TASK_TYPES.has(nextTaskTypeRaw as DocumentTaskType)
      ? (nextTaskTypeRaw as DocumentTaskType)
      : undefined;

  if (!chatSessionId) {
    return jsonError(400, "chat_session_required", "chatSessionId fehlt.");
  }

  if (continuation && parentForContinuation && nextTaskType) {
    const result = await startContinuationTask({
      supabase: guard.supabase,
      tenantId: guard.tenantId,
      userId: guard.userId,
      chatSessionId,
      parentTaskId: parentForContinuation,
      nextTaskType,
    });
    return NextResponse.json({ ok: true, ...result });
  }

  if (!message) {
    return jsonError(400, "message_required", "Nachricht fehlt.");
  }

  const result = await startOrRouteDocumentTask({
    supabase: guard.supabase,
    tenantId: guard.tenantId,
    userId: guard.userId,
    chatSessionId,
    message,
    taskType,
    parentTaskId,
    seedEntities,
  });

  if (result.useChat) {
    return NextResponse.json({ ok: true, useChat: true });
  }

  return NextResponse.json({ ok: true, ...result });
}
