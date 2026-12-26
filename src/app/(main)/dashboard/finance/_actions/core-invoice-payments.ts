"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { loadCoreInvoicePayments } from "@/lib/finance/core-invoice-payments.server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

type Result = { ok: true } | { ok: false; error: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Zahlung an einer Rechnung (Finanzkern) buchen. `amountMinor: null` = vollständig bezahlt
 * (offener Betrag). Den Status setzt der Trigger auf finance.invoice_payments.
 */
export async function recordCoreInvoicePayment(input: {
  invoiceId: string;
  amountMinor: number | null;
  paymentDate: string;
  reference?: string | null;
}): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "forbidden" };
  try {
    await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  } catch {
    return { ok: false, error: "forbidden" };
  }
  if (!DATE.test(input.paymentDate)) return { ok: false, error: "invalid_date" };

  const { data: inv } = await supabase
    .schema("finance")
    .from("invoices")
    .select("id, tenant_id, invoice_number, status, total_gross_minor, currency_code")
    .eq("id", input.invoiceId)
    .maybeSingle();
  if (!inv) return { ok: false, error: "not_found" };
  if (inv.status !== "sent" && inv.status !== "partial") return { ok: false, error: "invalid_status" };

  const payments = await loadCoreInvoicePayments(supabase, inv as Parameters<typeof loadCoreInvoicePayments>[1]);
  const amount = input.amountMinor === null ? payments.openMinor : Math.round(input.amountMinor);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "amount_positive" };
  if (amount > payments.openMinor) return { ok: false, error: "amount_exceeds_open" };

  const { error } = await supabase.schema("finance").from("invoice_payments").insert({
    tenant_id: inv.tenant_id,
    invoice_id: inv.id,
    amount_minor: amount,
    currency_code: inv.currency_code,
    payment_date: input.paymentDate,
    method: "bank_transfer",
    reference: input.reference?.trim().slice(0, 200) || null,
  });
  if (error) return { ok: false, error: "save_failed" };

  revalidatePath(Routes.finance.invoicesCore);
  revalidatePath(`${Routes.finance.invoicesCore}/${inv.id}`);
  return { ok: true };
}
