import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/** Eine Zahlung an einer Rechnung (Finanzkern oder Altmodell-Datensatz gleicher Nummer). */
export type CoreInvoicePaymentRow = {
  id: string;
  source: "core" | "legacy";
  date: string | null;
  amountMinor: number;
  currencyCode: string;
  reference: string | null;
};

export type CoreInvoicePayments = {
  invoiceId: string;
  status: string;
  currencyCode: string;
  totalMinor: number;
  paidMinor: number;
  openMinor: number;
  rows: CoreInvoicePaymentRow[];
};

type Row = Record<string, unknown>;

/**
 * Zahlungen einer Rechnung: neu gebuchte (finance.invoice_payments) und früher über den
 * Altmodell-Datensatz gleicher Nummer erfasste (public.finance_payments, status succeeded).
 */
export async function loadCoreInvoicePayments(
  supabase: SupabaseClient,
  invoice: {
    id: string;
    tenant_id: string;
    invoice_number: string | null;
    status: string;
    total_gross_minor: number;
    currency_code: string;
  },
): Promise<CoreInvoicePayments> {
  const { data: coreRows } = await supabase
    .schema("finance")
    .from("invoice_payments")
    .select("id, amount_minor, currency_code, payment_date, reference")
    .eq("invoice_id", invoice.id)
    .order("payment_date");

  const rows: CoreInvoicePaymentRow[] = ((coreRows ?? []) as Row[]).map((r) => ({
    id: String(r.id),
    source: "core",
    date: (r.payment_date as string | null) ?? null,
    amountMinor: Number(r.amount_minor ?? 0),
    currencyCode: String(r.currency_code ?? invoice.currency_code),
    reference: (r.reference as string | null) ?? null,
  }));

  const number = invoice.invoice_number?.trim();
  if (number) {
    const { data: legacy } = await supabase
      .from("finance_invoices")
      .select("id")
      .eq("tenant_id", invoice.tenant_id)
      .eq("invoice_number", number);
    const legacyIds = ((legacy ?? []) as Row[]).map((r) => String(r.id));
    if (legacyIds.length > 0) {
      const { data: pays } = await supabase
        .from("finance_payments")
        .select("id, amount, currency_code, paid_at, reference, status")
        .in("invoice_id", legacyIds)
        .eq("status", "succeeded");
      for (const r of (pays ?? []) as Row[]) {
        rows.push({
          id: String(r.id),
          source: "legacy",
          date: r.paid_at ? String(r.paid_at).slice(0, 10) : null,
          amountMinor: Math.round(Number(r.amount ?? 0) * 100),
          currencyCode: String(r.currency_code ?? invoice.currency_code),
          reference: (r.reference as string | null) ?? null,
        });
      }
    }
  }

  rows.sort((a, b) => String(a.date ?? "").localeCompare(String(b.date ?? "")));
  const paidMinor = rows.reduce((sum, r) => sum + r.amountMinor, 0);
  const totalMinor = Number(invoice.total_gross_minor ?? 0);
  return {
    invoiceId: invoice.id,
    status: invoice.status,
    currencyCode: invoice.currency_code,
    totalMinor,
    paidMinor,
    openMinor: Math.max(0, totalMinor - paidMinor),
    rows,
  };
}
