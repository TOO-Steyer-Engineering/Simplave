import type { SupabaseClient } from "@supabase/supabase-js";
import { invoiceBucketsFromItems, type DatevInvoiceItemRow } from "./invoice-buckets";
import type {
  DatevCreditNoteInput,
  DatevCustomerPaymentInput,
  DatevInvoiceInput,
  DatevPayableInput,
  DatevVendorPaymentInput,
} from "./map-documents-to-lines";
import type { DatevDocumentKind } from "./types";

export type DatevDocumentBundle = {
  invoices: DatevInvoiceInput[];
  creditNotes: DatevCreditNoteInput[];
  payables: DatevPayableInput[];
  customerPayments: DatevCustomerPaymentInput[];
  vendorPayments: DatevVendorPaymentInput[];
};

const EMPTY: DatevDocumentBundle = {
  invoices: [],
  creditNotes: [],
  payables: [],
  customerPayments: [],
  vendorPayments: [],
};

async function loadVendorsById(
  supabase: SupabaseClient,
  ids: (string | null | undefined)[],
): Promise<Map<string, { vendor_number: string | null; name: string }>> {
  const vendorById = new Map<string, { vendor_number: string | null; name: string }>();
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return vendorById;
  const { data: vendors } = await supabase
    .schema("finance")
    .from("vendors")
    .select("id, vendor_number, name")
    .in("id", unique);
  for (const vendor of vendors ?? []) {
    const row = vendor as { id: string; vendor_number: string | null; name: string };
    vendorById.set(row.id, { vendor_number: row.vendor_number, name: row.name });
  }
  return vendorById;
}

/** Steuersatz aus Netto und Steuer, auf ganze Prozent gerundet (Rundungscent je Position). */
export function taxRateBpsFromTotals(netMinor: number, taxMinor: number): number {
  if (netMinor <= 0 || taxMinor <= 0) return 0;
  return Math.round((taxMinor / netMinor) * 100) * 100;
}

export async function loadDatevDocuments(
  supabase: SupabaseClient,
  input: { dateFrom: string; dateTo: string; kinds: DatevDocumentKind[] },
): Promise<DatevDocumentBundle> {
  const out: DatevDocumentBundle = { ...EMPTY, invoices: [], creditNotes: [], payables: [], customerPayments: [], vendorPayments: [] };
  const kinds = new Set(input.kinds);

  if (kinds.has("sales_invoice")) {
    const { data: invoices } = await supabase
      .from("finance_invoices")
      .select("id, status, invoice_number, issue_date, customer_id, finance_customers(customer_number, name)")
      .in("status", ["sent", "paid", "overdue"])
      .gte("issue_date", input.dateFrom)
      .lte("issue_date", input.dateTo);
    const ids = (invoices ?? []).map((r: { id: string }) => r.id);
    const itemsByInvoice = new Map<string, DatevInvoiceItemRow[]>();
    if (ids.length > 0) {
      const { data: items } = await supabase
        .from("finance_invoice_items")
        .select("invoice_id, tax_rate_bps, line_subtotal_cents, line_tax_cents, amount")
        .in("invoice_id", ids);
      for (const item of items ?? []) {
        const list = itemsByInvoice.get(item.invoice_id) ?? [];
        list.push(item);
        itemsByInvoice.set(item.invoice_id, list);
      }
    }
    out.invoices = (invoices ?? []).map((row: Record<string, unknown>) => {
      const customer = row.finance_customers as { customer_number: string | null; name: string } | null;
      return {
        id: String(row.id),
        status: String(row.status),
        invoiceNumber: (row.invoice_number as string | null) ?? null,
        issueDate: String(row.issue_date),
        customerNumber: customer?.customer_number ?? null,
        customerName: customer?.name ?? "",
        buckets: invoiceBucketsFromItems(itemsByInvoice.get(String(row.id)) ?? []),
      };
    });

    // Finanzkern (finance.invoices): bis hierher fehlten diese Rechnungen im Export ganz.
    // Töpfe je Satz aus den Positionen; ältere Positionen ohne Satz aus den Kopfsummen.
    const { data: coreInvoices } = await supabase
      .schema("finance")
      .from("invoices")
      .select("id, status, invoice_number, invoice_date, total_net_minor, total_tax_minor, customers(customer_number, name)")
      .in("status", ["sent", "partial", "paid"])
      .gte("invoice_date", input.dateFrom)
      .lte("invoice_date", input.dateTo);
    const coreIds = ((coreInvoices ?? []) as { id: string }[]).map((r) => r.id);
    const coreItems = new Map<string, DatevInvoiceItemRow[]>();
    if (coreIds.length > 0) {
      const { data: items } = await supabase
        .schema("finance")
        .from("invoice_items")
        .select("invoice_id, tax_rate_bps, total_net_minor, tax_minor, tax_rate_id")
        .in("invoice_id", coreIds);
      for (const item of (items ?? []) as Record<string, unknown>[]) {
        if (!item.tax_rate_id && !Number(item.tax_rate_bps ?? 0)) continue;
        const list = coreItems.get(String(item.invoice_id)) ?? [];
        list.push({
          tax_rate_bps: Number(item.tax_rate_bps ?? 0),
          line_subtotal_cents: Number(item.total_net_minor ?? 0),
          line_tax_cents: Number(item.tax_minor ?? 0),
          amount: null,
        });
        coreItems.set(String(item.invoice_id), list);
      }
    }
    for (const row of (coreInvoices ?? []) as Record<string, unknown>[]) {
      const customer = row.customers as { customer_number: string | null; name: string } | null;
      const net = Number(row.total_net_minor ?? 0);
      const tax = Number(row.total_tax_minor ?? 0);
      const itemBuckets = invoiceBucketsFromItems(coreItems.get(String(row.id)) ?? []);
      const itemNet = itemBuckets.reduce((sum, b) => sum + b.netMinor, 0);
      out.invoices.push({
        id: String(row.id),
        status: String(row.status),
        invoiceNumber: (row.invoice_number as string | null) ?? null,
        issueDate: String(row.invoice_date),
        customerNumber: customer?.customer_number ?? null,
        customerName: customer?.name ?? "",
        buckets:
          itemBuckets.length > 0 && itemNet === net
            ? itemBuckets
            : [{ taxRateBps: taxRateBpsFromTotals(net, tax), netMinor: net, taxMinor: tax }],
      });
    }
  }

  if (kinds.has("credit_note")) {
    const { data } = await supabase
      .schema("finance")
      .from("credit_notes")
      .select("id, status, credit_note_number, issue_date, total_net_minor, total_gross_minor, customers(customer_number, name)")
      .eq("status", "finalized")
      .gte("issue_date", input.dateFrom)
      .lte("issue_date", input.dateTo);
    out.creditNotes = (data ?? []).map((row: Record<string, unknown>) => {
      const customer = row.customers as { customer_number: string | null; name: string } | null;
      const net = Number(row.total_net_minor ?? 0);
      const gross = Number(row.total_gross_minor ?? 0);
      return {
        id: String(row.id),
        status: String(row.status),
        creditNoteNumber: (row.credit_note_number as string | null) ?? null,
        issueDate: String(row.issue_date),
        customerNumber: customer?.customer_number ?? null,
        customerName: customer?.name ?? "",
        netMinor: net,
        taxMinor: Math.max(0, gross - net),
      };
    });
  }

  if (kinds.has("accounts_payable")) {
    const { data } = await supabase
      .from("finance_accounts_payable")
      .select("id, status, vendor_invoice_number, issue_date, subtotal_minor, tax_minor, vendor_id")
      .in("status", ["open", "partially_paid", "paid"])
      .gte("issue_date", input.dateFrom)
      .lte("issue_date", input.dateTo);
    const vendorById = await loadVendorsById(
      supabase,
      (data ?? []).map((row: { vendor_id: string | null }) => row.vendor_id),
    );
    out.payables = (data ?? []).map((row: Record<string, unknown>) => {
      const vendor = vendorById.get(String(row.vendor_id ?? ""));
      return {
        id: String(row.id),
        status: String(row.status),
        vendorInvoiceNumber: String(row.vendor_invoice_number),
        issueDate: String(row.issue_date),
        vendorNumber: vendor?.vendor_number ?? null,
        vendorName: vendor?.name ?? "",
        netMinor: Number(row.subtotal_minor ?? 0),
        taxMinor: Number(row.tax_minor ?? 0),
      };
    });
  }

  if (kinds.has("customer_payment")) {
    const { data } = await supabase
      .from("finance_payments")
      .select(
        "id, status, paid_at, amount, reference, finance_invoices(invoice_number, finance_customers(customer_number))",
      )
      .eq("status", "succeeded")
      .gte("paid_at", `${input.dateFrom}T00:00:00.000Z`)
      .lte("paid_at", `${input.dateTo}T23:59:59.999Z`);
    out.customerPayments = (data ?? []).map((row: Record<string, unknown>) => {
      const invoice = row.finance_invoices as
        | { invoice_number: string | null; finance_customers: { customer_number: string | null } | null }
        | null;
      return {
        id: String(row.id),
        status: String(row.status),
        paidAt: (row.paid_at as string | null) ?? null,
        amountMajor: Number(row.amount ?? 0),
        customerNumber: invoice?.finance_customers?.customer_number ?? null,
        invoiceNumber: invoice?.invoice_number ?? null,
        reference: (row.reference as string | null) ?? null,
      };
    });
  }

  if (kinds.has("vendor_payment")) {
    const { data } = await supabase
      .from("vendor_payment_run_items")
      .select("id, execution_status, executed_at, amount_gross, payment_reference, payee_vendor_id")
      .eq("execution_status", "executed")
      .gte("executed_at", `${input.dateFrom}T00:00:00.000Z`)
      .lte("executed_at", `${input.dateTo}T23:59:59.999Z`);
    const vendorById = await loadVendorsById(
      supabase,
      (data ?? []).map((row: { payee_vendor_id: string | null }) => row.payee_vendor_id),
    );
    out.vendorPayments = (data ?? []).map((row: Record<string, unknown>) => {
      const vendor = vendorById.get(String(row.payee_vendor_id ?? ""));
      return {
        id: String(row.id),
        executionStatus: String(row.execution_status),
        executedAt: (row.executed_at as string | null) ?? null,
        amountMajor: Number(row.amount_gross ?? 0),
        vendorNumber: vendor?.vendor_number ?? null,
        vendorInvoiceNumber: (row.payment_reference as string | null) ?? null,
      };
    });
  }

  return out;
}
