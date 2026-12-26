import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Startet einen Workflow-Lauf-Eintrag (Status running). Wird vom
 * Simplave-Trigger-Node aufgerufen, sobald er eine Nachricht emittiert; die
 * Lauf-ID wandert als msg._easyerpRunId durch den Flow und wird am Ende über
 * PATCH /runs/:id abgeschlossen.
 */
export async function POST(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  let body: {
    workflowId?: string;
    workflowName?: string;
    triggerEvent?: string;
    tenantId?: string;
    payload?: unknown;
    retryOf?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body.workflowId?.trim()) {
    return NextResponse.json({ error: "workflow_id_required" }, { status: 400 });
  }

  try {
    const supabase = await createServiceRoleClient();
    const { data, error } = await supabase
      .schema("automation")
      .from("workflow_runs")
      .insert({
        workflow_id: body.workflowId.trim(),
        workflow_name: body.workflowName?.trim() || null,
        trigger_event: body.triggerEvent?.trim() || null,
        tenant_id: body.tenantId || null,
        payload: body.payload ?? null,
        retry_of: body.retryOf || null,
        status: "running",
      })
      .select("id")
      .single();
    if (error) {
      return NextResponse.json({ error: "insert_failed", message: error.message }, { status: 500 });
    }
    return NextResponse.json({ runId: data.id });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
