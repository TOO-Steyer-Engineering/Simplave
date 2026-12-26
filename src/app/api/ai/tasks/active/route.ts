import { NextRequest, NextResponse } from "next/server";
import { findActiveAiTaskForSession } from "@/lib/ai/ai-tasks-service";
import { requireDocumentTaskAccess } from "@/lib/ai/document-task-guards.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const guard = await requireDocumentTaskAccess(false);
  if (!guard.ok) {
    return NextResponse.json({ ok: false, error: guard.code, message: guard.message }, { status: guard.status });
  }

  const chatSessionId = req.nextUrl.searchParams.get("chatSessionId")?.trim() ?? "";
  if (!chatSessionId) {
    return NextResponse.json({ ok: false, error: "chat_session_required" }, { status: 400 });
  }

  const task = await findActiveAiTaskForSession(guard.supabase, guard.tenantId, chatSessionId);
  if (!task) {
    return NextResponse.json({ ok: true, task: null });
  }

  return NextResponse.json({
    ok: true,
    task: {
      id: task.id,
      taskType: task.task_type,
      status: task.status,
      slots: task.slots,
      resolvedEntities: task.resolved_entities,
      turnCount: task.turn_count,
    },
  });
}
