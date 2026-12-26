import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Listet Projekte eines Mandanten – für das Projekt-Dropdown im Node und die
 * Aktion "Projekte abrufen".
 *
 * Query: tenantId (Pflicht), status (optional), activeOnly (optional), limit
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
  const statusFilter = url.searchParams.get("status")?.trim();
  const activeOnly = url.searchParams.get("activeOnly") === "true";
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? 200) || 200), 500);

  try {
    const supabase = await createServiceRoleClient();
    let query = supabase
      .from("projects")
      .select(
        "id, code, name, status, customer_name, start_date, end_date, is_active, is_billable, budget_hours",
      )
      .eq("tenant_id", tenantId)
      .order("name", { ascending: true })
      .limit(limit);
    if (statusFilter) query = query.eq("status", statusFilter);
    if (activeOnly) query = query.eq("is_active", true);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }

    const projects = (data ?? []).map((p) => ({
      id: p.id as string,
      code: (p.code as string) ?? null,
      name: (p.name as string) ?? null,
      status: (p.status as string) ?? null,
      customerName: (p.customer_name as string) ?? null,
      startDate: (p.start_date as string) ?? null,
      endDate: (p.end_date as string) ?? null,
      isActive: Boolean(p.is_active),
      isBillable: Boolean(p.is_billable),
      budgetHours: (p.budget_hours as number) ?? null,
    }));
    return NextResponse.json({ tenantId, count: projects.length, projects });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
