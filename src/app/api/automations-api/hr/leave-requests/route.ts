import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Listet Urlaubs-/Abwesenheitsanträge eines Mandanten – Aktion "Get Leave
 * Requests" und Basis für den Trigger "Leave Request Submitted" (status PENDING).
 *
 * Query: tenantId (Pflicht), status (optional, z. B. PENDING), limit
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
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? 200) || 200), 500);

  try {
    const supabase = await createServiceRoleClient();
    let query = supabase
      .from("hr_core_leave_requests")
      .select(
        "id, employee_id, leave_type_id, start_date, end_date, days_count, status, submitted_at, hr_core_employees(first_name, last_name, employee_number), hr_core_leave_types(name, code)",
      )
      .eq("tenant_id", tenantId)
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .limit(limit);
    if (statusFilter) query = query.eq("status", statusFilter);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }

    const requests = (data ?? []).map((row) => {
      const emp = row.hr_core_employees as
        | { first_name?: string; last_name?: string; employee_number?: string }
        | null;
      const type = row.hr_core_leave_types as { name?: string; code?: string } | null;
      const employeeName = [emp?.first_name, emp?.last_name].filter(Boolean).join(" ") || null;
      return {
        id: row.id as string,
        employeeId: (row.employee_id as string) ?? null,
        employeeName,
        employeeNumber: emp?.employee_number ?? null,
        leaveTypeId: (row.leave_type_id as string) ?? null,
        leaveType: type?.name ?? type?.code ?? null,
        startDate: (row.start_date as string) ?? null,
        endDate: (row.end_date as string) ?? null,
        daysCount: (row.days_count as number) ?? null,
        status: (row.status as string) ?? null,
        submittedAt: (row.submitted_at as string) ?? null,
      };
    });
    return NextResponse.json({ tenantId, count: requests.length, leaveRequests: requests });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
