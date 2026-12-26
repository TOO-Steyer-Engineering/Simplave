import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Listet Zahlungen eines Mandanten – Aktion "Get Payments" und Basis für den
 * Trigger "Payment Received" (Dedupe per id im Node).
 *
 * Query: tenantId (Pflicht), status (optional, default "succeeded"), limit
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
  const statusParam = url.searchParams.get("status")?.trim();
  const status = statusParam === "all" ? null : statusParam || "succeeded";
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? 200) || 200), 500);

  try {
    const supabase = await createServiceRoleClient();
    let query = supabase
      .from("finance_payments")
      .select("id, invoice_id, amount, currency_code, status, paid_at, reference, finance_invoices(invoice_number)")
      .eq("tenant_id", tenantId)
      .order("paid_at", { ascending: false })
      .limit(limit);
    if (status) query = query.eq("status", status);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }

    const payments = (data ?? []).map((row) => {
      const invoice = row.finance_invoices as { invoice_number?: string } | null;
      return {
        id: row.id as string,
        invoiceId: (row.invoice_id as string) ?? null,
        invoiceNumber: invoice?.invoice_number ?? null,
        amount: (row.amount as number) ?? null,
        currencyCode: (row.currency_code as string) ?? null,
        status: (row.status as string) ?? null,
        paidAt: (row.paid_at as string) ?? null,
        reference: (row.reference as string) ?? null,
      };
    });
    return NextResponse.json({ tenantId, count: payments.length, payments });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
