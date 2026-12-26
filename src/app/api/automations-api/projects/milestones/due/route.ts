import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Fällige Projekt-Meilensteine – Grundlage für den Trigger "Meilenstein fällig"
 * und die Aktion "Fällige Meilensteine abrufen".
 *
 * Query: tenantId (Pflicht), withinDays (optional, Vorlauf in Tagen, default 0),
 *        includeCompleted (optional), limit
 */
export async function GET(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  const url = new URL(req.url);
  const tenantId = url.searchParams.get("tenantId")?.trim();
  if (!tenantId) {
    return NextResponse.json(
      { error: "missing_tenant", message: "Parameter tenantId ist erforderlich." },
      { status: 400 },
    );
  }
  const withinDays = Math.max(0, Number(url.searchParams.get("withinDays") ?? 0) || 0);
  const includeCompleted = url.searchParams.get("includeCompleted") === "true";
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? 200) || 200), 500);

  try {
    const supabase = await createServiceRoleClient();
    const horizon = new Date(Date.now() + withinDays * 86_400_000).toISOString().slice(0, 10);
    let query = supabase
      .from("project_milestones")
      .select("id, project_id, title, due_date, completed_at, projects(name, code, status)")
      .eq("tenant_id", tenantId)
      .not("due_date", "is", null)
      .lte("due_date", horizon)
      .order("due_date", { ascending: true })
      .limit(limit);
    if (!includeCompleted) query = query.is("completed_at", null);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }

    const today = Date.now();
    const milestones = (data ?? []).map((m) => {
      const dueDate = m.due_date as string | null;
      const project = m.projects as { name?: string; code?: string; status?: string } | null;
      const daysUntilDue = dueDate
        ? Math.floor((new Date(dueDate).getTime() - today) / 86_400_000)
        : null;
      return {
        id: m.id as string,
        projectId: (m.project_id as string) ?? null,
        projectName: project?.name ?? null,
        projectCode: project?.code ?? null,
        title: (m.title as string) ?? null,
        dueDate,
        daysUntilDue,
        completedAt: (m.completed_at as string) ?? null,
      };
    });
    return NextResponse.json({ tenantId, count: milestones.length, milestones });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
