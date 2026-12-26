import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Liefert überfällige Rechnungen für einen Mandanten – Grundlage für den
 * Simplave-Trigger ("Überfällige Rechnung") und die Aktion ("Überfällige abrufen").
 *
 * Query: tenantId (Pflicht), minDaysOverdue (optional), limit (optional, <=500)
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
  const minDaysOverdue = Math.max(0, Number(url.searchParams.get("minDaysOverdue") ?? 0) || 0);
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? 200) || 200), 500);

  try {
    const supabase = await createServiceRoleClient();
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabase
      .from("finance_invoices")
      .select(
        "id, invoice_number, customer_id, status, due_date, total_cents, currency_code, finance_customers(name)",
      )
      .eq("tenant_id", tenantId)
      .in("status", ["sent", "partial"])
      .not("due_date", "is", null)
      .lt("due_date", today)
      .order("due_date", { ascending: true })
      .limit(limit);
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }

    const now = Date.now();
    const items = (data ?? [])
      .map((row) => {
        const dueDate = row.due_date as string | null;
        const daysOverdue = dueDate
          ? Math.floor((now - new Date(dueDate).getTime()) / 86_400_000)
          : 0;
        const customer = row.finance_customers as { name?: string } | null;
        return {
          id: row.id as string,
          invoiceNumber: (row.invoice_number as string) ?? null,
          customerId: (row.customer_id as string) ?? null,
          customerName: customer?.name ?? null,
          status: (row.status as string) ?? null,
          dueDate,
          daysOverdue,
          totalCents: (row.total_cents as number) ?? null,
          currencyCode: (row.currency_code as string) ?? null,
        };
      })
      .filter((item) => item.daysOverdue >= minDaysOverdue);

    return NextResponse.json({ tenantId, count: items.length, invoices: items });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
