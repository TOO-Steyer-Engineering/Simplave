import { NextRequest, NextResponse } from "next/server";
import { requireDocumentTaskAccess } from "@/lib/ai/document-task-guards.server";
import { processDocumentTaskTurn } from "@/lib/ai/document-task-orchestrator";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  const guard = await requireDocumentTaskAccess(false);
  if (!guard.ok) {
    return NextResponse.json({ ok: false, error: guard.code, message: guard.message }, { status: guard.status });
  }

  const { id: taskId } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const message =
    typeof (body as { message?: unknown }).message === "string"
      ? (body as { message: string }).message.trim()
      : "";
  if (!message) {
    return NextResponse.json({ ok: false, error: "message_required" }, { status: 400 });
  }

  const result = await processDocumentTaskTurn({
    supabase: guard.supabase,
    tenantId: guard.tenantId,
    userId: guard.userId,
    taskId,
    message,
  });

  return NextResponse.json({ ok: true, ...result });
}
