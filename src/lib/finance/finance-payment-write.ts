/**
 * FPWP1: Kanonische Zahlungserfassung gegen finance_invoices (public.finance_payments).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type FinancePaymentStatus = "pending" | "succeeded" | "failed" | "refunded";

export type FinancePaymentRow = {
  id: string;
  invoice_id: string | null;
  amount: number;
  currency_code: string;
  status: FinancePaymentStatus;
  paid_at: string | null;
  reference: string | null;
  created_at: string;
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function isPaymentStatus(v: unknown): v is FinancePaymentStatus {
  return v === "pending" || v === "succeeded" || v === "failed" || v === "refunded";
}

export function parseFinancePaymentRow(row: unknown): FinancePaymentRow | null {
  if (!isRecord(row)) return null;
  const id = row.id;
  const invoice_id = row.invoice_id;
  const amount = row.amount;
  const currency_code = row.currency_code;
  const status = row.status;
  const created_at = row.created_at;
  if (
    typeof id !== "string" ||
    (invoice_id !== null && typeof invoice_id !== "string") ||
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    typeof currency_code !== "string" ||
    !isPaymentStatus(status) ||
    typeof created_at !== "string"
  ) {
    return null;
  }
  const paid_at = row.paid_at;
  const reference = row.reference;
  if (paid_at !== null && typeof paid_at !== "string") return null;
  if (reference !== null && typeof reference !== "string") return null;
  return {
    id,
    invoice_id: invoice_id ?? null,
    amount,
    currency_code,
    status,
    paid_at,
    reference,
    created_at,
  };
}

export function invoiceTotalCents(inv: { total_cents: number | null; total: number | null }): number {
  if (inv.total_cents != null && Number.isFinite(inv.total_cents)) {
    return inv.total_cents;
  }
  const t = inv.total;
  if (t != null && Number.isFinite(t)) {
    return Math.round(t * 100);
  }
  return 0;
}

export async function sumSucceededPaymentCentsForInvoice(
  supabase: SupabaseClient,
  tenantId: string,
  invoiceId: string
): Promise<number> {
  const { data, error } = await supabase
    .from("finance_payments")
    .select("amount, status")
    .eq("tenant_id", tenantId)
    .eq("invoice_id", invoiceId)
    .eq("status", "succeeded");
  if (error) throw error;
  let sum = 0;
  for (const r of data ?? []) {
    if (!isRecord(r)) continue;
    const a = r.amount;
    if (typeof a !== "number" || !Number.isFinite(a)) continue;
    sum += Math.round(a * 100);
  }
  return sum;
}

export const FINANCE_PAYMENT_VALIDATION = {
  INVALID_STATUS: "finance.invoices.payments.errors.invalidInvoiceStatus",
  AMOUNT_POSITIVE: "finance.invoices.payments.errors.amountPositive",
  AMOUNT_EXCEEDS_OPEN: "finance.invoices.payments.errors.amountExceedsOpen",
  AMOUNT_INVALID: "finance.invoices.payments.errors.amountInvalid",
} as const;

export function validatePaymentAmountCents(params: {
  amountCents: number;
  invoiceTotalCents: number;
  alreadyPaidCents: number;
}): { ok: true } | { ok: false; code: string } {
  if (!Number.isFinite(params.amountCents) || !Number.isInteger(params.amountCents)) {
    return { ok: false, code: FINANCE_PAYMENT_VALIDATION.AMOUNT_INVALID };
  }
  if (params.amountCents <= 0) {
    return { ok: false, code: FINANCE_PAYMENT_VALIDATION.AMOUNT_POSITIVE };
  }
  const open = Math.max(0, params.invoiceTotalCents - params.alreadyPaidCents);
  if (params.amountCents > open) {
    return { ok: false, code: FINANCE_PAYMENT_VALIDATION.AMOUNT_EXCEEDS_OPEN };
  }
  return { ok: true };
}

export function canRecordPaymentAgainstInvoiceStatus(status: string): boolean {
  return status === "sent" || status === "overdue";
}

export type CanonicalInvoicePaymentSlice = {
  id: string;
  status: string;
  total_cents: number | null;
  total: number | null;
  currency_code: string;
};

/** Kanonische public.finance_invoices-Zeile per Rechnungsnummer (Core-Dialog → Zahlungspfad). */
export async function resolveCanonicalInvoiceByNumber(
  supabase: SupabaseClient,
  tenantId: string,
  invoiceNumber: string,
): Promise<CanonicalInvoicePaymentSlice | null> {
  const trimmed = invoiceNumber.trim();
  if (!trimmed) return null;

  const { data, error } = await supabase
    .from("finance_invoices")
    .select("id, status, total_cents, total, currency_code")
    .eq("tenant_id", tenantId)
    .eq("invoice_number", trimmed)
    .maybeSingle();

  if (error) throw error;
  if (!data || typeof data.id !== "string") return null;

  return {
    id: data.id,
    status: (data.status as string) ?? "",
    total_cents: data.total_cents as number | null,
    total: data.total as number | null,
    currency_code: (data.currency_code as string) ?? "EUR",
  };
}

export async function listPaymentsForCanonicalInvoice(
  supabase: SupabaseClient,
  invoiceId: string,
): Promise<FinancePaymentRow[]> {
  const { data, error } = await supabase
    .from("finance_payments")
    .select("id, invoice_id, amount, currency_code, status, paid_at, reference, created_at")
    .eq("invoice_id", invoiceId)
    .order("paid_at", { ascending: false });

  if (error) throw error;

  return (data ?? [])
    .map((row) => parseFinancePaymentRow(row))
    .filter((p): p is FinancePaymentRow => p != null);
}
