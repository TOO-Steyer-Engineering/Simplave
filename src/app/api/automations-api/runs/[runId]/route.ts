import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Schließt einen Workflow-Lauf ab (success/error) — vom Status-Node gerufen. */
export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ runId: string }> },
) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  const { runId } = await ctx.params;
  let body: { status?: string; errorMessage?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const status = body.status === "error" ? "error" : "success";

  try {
    const supabase = await createServiceRoleClient();
    const { error } = await supabase
      .schema("automation")
      .from("workflow_runs")
      .update({
        status,
        finished_at: new Date().toISOString(),
        error_message: status === "error" ? (body.errorMessage ?? "").slice(0, 2000) || null : null,
      })
      .eq("id", runId);
    if (error) {
      return NextResponse.json({ error: "update_failed", message: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
