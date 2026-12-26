import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Liefert eine einzelne Rechnung inkl. Positionen – Aktion "Get Invoice".
 *
 * Query: tenantId (Pflicht, Mandanten-Validierung)
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  const { id } = await ctx.params;
  const url = new URL(req.url);
  const tenantId = url.searchParams.get("tenantId")?.trim();
  if (!tenantId) {
    return NextResponse.json(
      { error: "missing_tenant", message: "Parameter tenantId ist erforderlich." },
      { status: 400 },
    );
  }

  try {
    const supabase = await createServiceRoleClient();
    const { data: inv, error } = await supabase
      .from("finance_invoices")
      .select(
        "id, tenant_id, invoice_number, customer_id, status, issue_date, due_date, subtotal_cents, tax_cents, total_cents, total, currency_code, finance_customers(name, email)",
      )
      .eq("id", id)
      .single();
    if (error || !inv) {
      return NextResponse.json({ error: "not_found", message: "Invoice not found." }, { status: 404 });
    }
    if ((inv.tenant_id as string) !== tenantId) {
      return NextResponse.json(
        { error: "tenant_mismatch", message: "Invoice belongs to a different tenant." },
        { status: 403 },
      );
    }

    const { data: itemRows } = await supabase
      .from("finance_invoice_items")
      .select("id, title, description, quantity, unit_price_cents, line_total_cents, tax_rate_bps, position")
      .eq("invoice_id", id)
      .order("position", { ascending: true });

    const customer = inv.finance_customers as { name?: string; email?: string } | null;
    const items = (itemRows ?? []).map((it) => ({
      id: it.id as string,
      title: (it.title as string) ?? null,
      description: (it.description as string) ?? null,
      quantity: (it.quantity as number) ?? null,
      unitPriceCents: (it.unit_price_cents as number) ?? null,
      lineTotalCents: (it.line_total_cents as number) ?? null,
      taxRateBps: (it.tax_rate_bps as number) ?? null,
    }));

    return NextResponse.json({
      invoice: {
        id: inv.id as string,
        invoiceNumber: (inv.invoice_number as string) ?? null,
        customerId: (inv.customer_id as string) ?? null,
        customerName: customer?.name ?? null,
        customerEmail: customer?.email ?? null,
        status: (inv.status as string) ?? null,
        issueDate: (inv.issue_date as string) ?? null,
        dueDate: (inv.due_date as string) ?? null,
        subtotalCents: (inv.subtotal_cents as number) ?? null,
        taxCents: (inv.tax_cents as number) ?? null,
        totalCents: (inv.total_cents as number) ?? null,
        total: (inv.total as number) ?? null,
        currencyCode: (inv.currency_code as string) ?? null,
        items,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
