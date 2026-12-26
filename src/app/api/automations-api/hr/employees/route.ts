import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Listet Mitarbeiter eines Mandanten – Aktion "Get Employees".
 *
 * Bewusst NUR kuratierte, nicht-sensible Stammdaten (kein Lohn, keine Bank-,
 * Steuer- oder Sozialversicherungsdaten).
 *
 * Query: tenantId (Pflicht), activeOnly (optional), search (optional), limit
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
  const activeOnly = url.searchParams.get("activeOnly") === "true";
  const search = url.searchParams.get("search")?.trim();
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? 200) || 200), 500);

  try {
    const supabase = await createServiceRoleClient();
    let query = supabase
      .from("hr_core_employees")
      .select(
        "id, employee_number, first_name, last_name, work_email, email, phone, job_title, department_id, status, is_active",
      )
      .eq("tenant_id", tenantId)
      .order("last_name", { ascending: true })
      .limit(limit);
    if (activeOnly) query = query.eq("is_active", true);
    if (search) {
      const term = `%${search.replace(/[%_]/gu, "")}%`;
      query = query.or(
        `first_name.ilike.${term},last_name.ilike.${term},employee_number.ilike.${term},work_email.ilike.${term}`,
      );
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }

    const employees = (data ?? []).map((row) => ({
      id: row.id as string,
      employeeNumber: (row.employee_number as string) ?? null,
      firstName: (row.first_name as string) ?? null,
      lastName: (row.last_name as string) ?? null,
      email: (row.work_email as string) ?? (row.email as string) ?? null,
      phone: (row.phone as string) ?? null,
      jobTitle: (row.job_title as string) ?? null,
      departmentId: (row.department_id as string) ?? null,
      status: (row.status as string) ?? null,
      isActive: Boolean(row.is_active),
    }));
    return NextResponse.json({ tenantId, count: employees.length, employees });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
