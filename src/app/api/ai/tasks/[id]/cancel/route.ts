import { NextResponse } from "next/server";
import { updateAiTask } from "@/lib/ai/ai-tasks-service";
import { requireDocumentTaskAccess } from "@/lib/ai/document-task-guards.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: Request, context: RouteContext) {
  const guard = await requireDocumentTaskAccess(false);
  if (!guard.ok) {
    return NextResponse.json({ ok: false, error: guard.code, message: guard.message }, { status: guard.status });
  }

  const { id: taskId } = await context.params;
  const ok = await updateAiTask(guard.supabase, taskId, { status: "cancelled" });
  if (!ok) {
    return NextResponse.json({ ok: false, error: "cancel_failed" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    taskId,
    status: "cancelled",
    assistantMessage: "Vorgang abgebrochen.",
  });
}
