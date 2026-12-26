import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ALLOWED_STATUS = new Set(["ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]);

/**
 * Postet ein Projekt-Statusupdate (Aktion "Statusupdate posten"). Legt eine
 * Zeile in project_status_updates an und spiegelt den Status optional in die
 * Projektzeile (projects.status).
 *
 * Body: { tenantId, projectId, status, note?, reportedAt?, updateProjectStatus? }
 */
export async function POST(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  let body: {
    tenantId?: string;
    projectId?: string;
    status?: string;
    note?: string;
    reportedAt?: string;
    updateProjectStatus?: boolean;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body", message: "JSON-Body erwartet." }, { status: 400 });
  }

  const tenantId = body.tenantId?.trim();
  const projectId = body.projectId?.trim();
  const status = body.status?.trim().toUpperCase();
  if (!tenantId || !projectId || !status) {
    return NextResponse.json(
      { error: "missing_fields", message: "tenantId, projectId und status sind erforderlich." },
      { status: 400 },
    );
  }
  if (!ALLOWED_STATUS.has(status)) {
    return NextResponse.json(
      {
        error: "invalid_status",
        message: `status muss einer von ${[...ALLOWED_STATUS].join(", ")} sein.`,
      },
      { status: 400 },
    );
  }

  const reportedAt =
    body.reportedAt && /^\d{4}-\d{2}-\d{2}$/u.test(body.reportedAt)
      ? body.reportedAt
      : new Date().toISOString().slice(0, 10);

  try {
    const supabase = await createServiceRoleClient();

    // Projekt muss zum Mandanten gehören (verhindert mandantenübergreifende Writes).
    const { data: project, error: projErr } = await supabase
      .from("projects")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("id", projectId)
      .maybeSingle();
    if (projErr) {
      return NextResponse.json({ error: "query_failed", message: projErr.message }, { status: 500 });
    }
    if (!project) {
      return NextResponse.json(
        { error: "project_not_found", message: "Projekt nicht gefunden für diesen Mandanten." },
        { status: 404 },
      );
    }

    const { data: inserted, error: insErr } = await supabase
      .from("project_status_updates")
      .insert({
        tenant_id: tenantId,
        project_id: projectId,
        status,
        note: body.note?.trim() || null,
        reported_at: reportedAt,
      })
      .select("id, project_id, status, note, reported_at, created_at")
      .single();
    if (insErr) {
      return NextResponse.json({ error: "insert_failed", message: insErr.message }, { status: 500 });
    }

    let projectStatusUpdated = false;
    if (body.updateProjectStatus !== false) {
      const { error: updErr } = await supabase
        .from("projects")
        .update({ status })
        .eq("tenant_id", tenantId)
        .eq("id", projectId);
      projectStatusUpdated = !updErr;
    }

    return NextResponse.json({ ok: true, statusUpdate: inserted, projectStatusUpdated });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
