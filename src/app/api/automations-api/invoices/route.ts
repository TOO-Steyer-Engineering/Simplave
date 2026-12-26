import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Listet Rechnungen eines Mandanten – Aktion "Get Invoices".
 *
 * Query: tenantId (Pflicht), status (optional), customerId (optional), limit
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
  const customerId = url.searchParams.get("customerId")?.trim();
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? 200) || 200), 500);

  try {
    const supabase = await createServiceRoleClient();
    let query = supabase
      .from("finance_invoices")
      .select(
        "id, invoice_number, customer_id, status, issue_date, due_date, total_cents, total, currency_code, finance_customers(name)",
      )
      .eq("tenant_id", tenantId)
      .order("issue_date", { ascending: false })
      .limit(limit);
    if (statusFilter) query = query.eq("status", statusFilter);
    if (customerId) query = query.eq("customer_id", customerId);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }

    const invoices = (data ?? []).map((row) => {
      const customer = row.finance_customers as { name?: string } | null;
      return {
        id: row.id as string,
        invoiceNumber: (row.invoice_number as string) ?? null,
        customerId: (row.customer_id as string) ?? null,
        customerName: customer?.name ?? null,
        status: (row.status as string) ?? null,
        issueDate: (row.issue_date as string) ?? null,
        dueDate: (row.due_date as string) ?? null,
        totalCents: (row.total_cents as number) ?? null,
        total: (row.total as number) ?? null,
        currencyCode: (row.currency_code as string) ?? null,
      };
    });
    return NextResponse.json({ tenantId, count: invoices.length, invoices });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
