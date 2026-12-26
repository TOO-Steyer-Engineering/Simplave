import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";
import { notifyInvoicePaymentBooked } from "@/lib/notifications/notify-invoice-payment-booked";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Erfasst eine Zahlung gegen eine Rechnung (Insert finance_payments, status
 * "succeeded") – Aktion "Mark Paid". Setzt die Rechnung auf "paid", sobald der
 * Gesamtbetrag erreicht ist (analog zur App-Logik recordInvoicePayment).
 *
 * Body: tenantId (Pflicht), amount (Major-Units, optional = Rest), paidDate
 * (YYYY-MM-DD, optional = heute), reference (optional)
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  const { id } = await ctx.params;
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
  if (!tenantId) {
    return NextResponse.json(
      { error: "missing_tenant", message: "Feld tenantId ist erforderlich." },
      { status: 400 },
    );
  }

  try {
    const supabase = await createServiceRoleClient();
    const { data: inv, error: invErr } = await supabase
      .from("finance_invoices")
      .select("id, tenant_id, status, total_cents, currency_code")
      .eq("id", id)
      .single();
    if (invErr || !inv) {
      return NextResponse.json({ error: "not_found", message: "Invoice not found." }, { status: 404 });
    }
    if ((inv.tenant_id as string) !== tenantId) {
      return NextResponse.json(
        { error: "tenant_mismatch", message: "Invoice belongs to a different tenant." },
        { status: 403 },
      );
    }

    const totalCents = Number(inv.total_cents ?? 0) || 0;

    const { data: existing } = await supabase
      .from("finance_payments")
      .select("amount")
      .eq("tenant_id", tenantId)
      .eq("invoice_id", id)
      .eq("status", "succeeded");
    const paidSoFarCents = (existing ?? []).reduce(
      (sum, p) => sum + Math.round((Number(p.amount) || 0) * 100),
      0,
    );

    const remainingCents = Math.max(0, totalCents - paidSoFarCents);
    const requestedAmount = Number(body.amount);
    const amountCents =
      Number.isFinite(requestedAmount) && requestedAmount > 0
        ? Math.round(requestedAmount * 100)
        : remainingCents;
    if (amountCents <= 0) {
      return NextResponse.json(
        { error: "invalid_amount", message: "Betrag muss größer als 0 sein." },
        { status: 400 },
      );
    }

    const dateRe = /^\d{4}-\d{2}-\d{2}$/u;
    const rawDate = typeof body.paidDate === "string" ? body.paidDate.trim() : "";
    const paidDate = dateRe.test(rawDate) ? rawDate : new Date().toISOString().slice(0, 10);
    const paidAt = new Date(`${paidDate}T12:00:00.000Z`).toISOString();
    const reference = typeof body.reference === "string" ? body.reference.trim() || null : null;

    const { data: inserted, error: insErr } = await supabase
      .from("finance_payments")
      .insert({
        tenant_id: tenantId,
        invoice_id: id,
        amount: amountCents / 100,
        currency_code: (inv.currency_code as string) ?? "EUR",
        status: "succeeded",
        paid_at: paidAt,
        reference,
      })
      .select("id, amount, paid_at, reference, status")
      .single();
    if (insErr) {
      return NextResponse.json({ error: "insert_failed", message: insErr.message }, { status: 500 });
    }

    const status = (inv.status as string) ?? "";
    const newPaidCents = paidSoFarCents + amountCents;
    let invoiceMarkedPaid = false;
    if (totalCents > 0 && newPaidCents >= totalCents && (status === "sent" || status === "overdue")) {
      const { error: rpcErr } = await supabase.rpc("finance_set_invoice_status", {
        p_invoice_id: id,
        p_status: "paid",
      });
      if (!rpcErr) invoiceMarkedPaid = true;
    }

    const paymentId = (inserted as { id?: string } | null)?.id;
    if (paymentId) {
      try {
        await notifyInvoicePaymentBooked({
          tenantId,
          actorUserId: "",
          invoiceId: id,
          paymentId,
        });
      } catch {
        /* Zahlung bleibt gültig */
      }
    }

    return NextResponse.json({
      ok: true,
      payment: inserted,
      invoiceMarkedPaid,
      totalCents,
      paidCents: newPaidCents,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
