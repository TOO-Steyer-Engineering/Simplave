/**
 * Finance Overview MVP – sichere Aggregationen für die Finance-Hauptseite.
 * Nutzt ausschließlich kanonische Quellen: public.finance_invoices, public.finance_payments,
 * finance.dunning_notices, vendor_payment_run_service.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { listVendorPaymentRuns } from "@/lib/company/vendor-payment-run-service";
import { normalizeFinanceCurrencyCode } from "@/lib/finance/finance-currency-aggregation";

export type FinanceOverviewAggregates = {
  invoices: {
    openCount: number;
    overdueCount: number;
    openTotalCents: number;
    openSample: Array<{ id: string; invoice_number: string | null; due_date: string | null; total_cents: number | null; currency_code: string }>;
  };
  payments: {
    countLast30Days: number;
    sumLast30DaysCents: number;
  };
  dunning: {
    openCount: number;
  };
  vendorPaymentRuns: {
    totalRuns: number;
    draftCount: number;
    validatedCount: number;
    exportedCount: number;
    exceptionRunsCount: number;
  };
};

/**
 * Lädt alle Aggregate für die Finance-Overview.
 * Zeitbezug: offene Rechnungen = aktuell; Zahlungen = letzte 30 Tage.
 */
export async function getFinanceOverviewAggregates(
  supabase: SupabaseClient,
  tenantId: string
): Promise<FinanceOverviewAggregates> {
  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [invoiceRes, paymentsRes, dunningRes, runs] = await Promise.all([
    loadInvoiceAggregates(supabase, tenantId, today),
    loadPaymentsAggregates(supabase, tenantId, thirtyDaysAgo, today),
    loadDunningAggregates(supabase, tenantId),
    listVendorPaymentRuns(supabase, tenantId),
  ]);

  const nonCancelled = runs.filter((r) => r.status !== "cancelled");

  return {
    invoices: invoiceRes,
    payments: paymentsRes,
    dunning: dunningRes,
    vendorPaymentRuns: {
      totalRuns: nonCancelled.length,
      draftCount: nonCancelled.filter((r) => r.status === "draft").length,
      validatedCount: nonCancelled.filter((r) => r.status === "validated").length,
      exportedCount: nonCancelled.filter((r) => r.status === "exported").length,
      exceptionRunsCount: 0, // Leichtgewichtig: Für Overview nicht berechnet; Drilldown zur Reporting-Seite
    },
  };
}

async function loadInvoiceAggregates(
  supabase: SupabaseClient,
  tenantId: string,
  today: string
): Promise<FinanceOverviewAggregates["invoices"]> {
  const { data } = await supabase
    .from("finance_invoices")
    .select("id, invoice_number, due_date, total_cents, currency_code")
    .eq("tenant_id", tenantId)
    .in("status", ["sent"])
    .order("due_date", { ascending: true, nullsFirst: true })
    .limit(100);

  const rows = data ?? [];
  const overdue = rows.filter((r) => r.due_date && r.due_date < today);
  const openTotalCents = rows.reduce((sum, r) => {
    const cents = r.total_cents ?? 0;
    return sum + cents;
  }, 0);

  return {
    openCount: rows.length,
    overdueCount: overdue.length,
    openTotalCents,
    openSample: rows.slice(0, 5).map((r) => ({
      id: r.id,
      invoice_number: r.invoice_number,
      due_date: r.due_date,
      total_cents: r.total_cents ?? null,
      currency_code: normalizeFinanceCurrencyCode(r.currency_code),
    })),
  };
}

async function loadPaymentsAggregates(
  supabase: SupabaseClient,
  tenantId: string,
  fromDate: string,
  toDate: string
): Promise<FinanceOverviewAggregates["payments"]> {
  const { data } = await supabase
    .from("finance_payments")
    .select("amount, status")
    .eq("tenant_id", tenantId)
    .eq("status", "succeeded")
    .gte("paid_at", fromDate)
    .lte("paid_at", `${toDate}T23:59:59.999Z`);

  const rows = data ?? [];
  const sumCents = rows.reduce((sum, r) => sum + Math.round((r.amount ?? 0) * 100), 0);

  return {
    countLast30Days: rows.length,
    sumLast30DaysCents: sumCents,
  };
}

async function loadDunningAggregates(
  supabase: SupabaseClient,
  tenantId: string
): Promise<FinanceOverviewAggregates["dunning"]> {
  const { count } = await supabase
    .schema("finance")
    .from("dunning_notices")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .in("status", ["draft", "sent"]);

  return {
    openCount: count ?? 0,
  };
}
