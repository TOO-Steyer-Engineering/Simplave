import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanySnapshot } from "@/lib/company/snapshot";
import { buildCompanySnapshotForConsumer, validateCompanySnapshot } from "@/lib/company/snapshot";
import type { FinanceEInvoiceCustomer, FinanceEInvoiceItem, FinanceEInvoiceSource } from "./map-finance-invoice";

export type FinanceInvoiceEInvoiceRow = {
  id: string;
  tenant_id: string;
  customer_id: string | null;
  invoice_number: string | null;
  issue_date: string | null;
  due_date: string | null;
  created_at: string;
  currency_code: string | null;
  subject: string | null;
  buyer_reference: string | null;
  subtotal_cents: number | null;
  tax_cents: number | null;
  total_cents: number | null;
  legal_entity_id: string | null;
  location_id: string | null;
  bank_account_id: string | null;
  company_snapshot: CompanySnapshot | null;
};

export type FinanceInvoiceItemEInvoiceRow = {
  position: number | null;
  title: string | null;
  description: string | null;
  quantity: number | string | null;
  unit_price: number | string | null;
  unit_price_cents: number | null;
  tax_rate_bps: number | null;
  unit_code: string | null;
  tax_category_code: string | null;
};

export type FinanceCustomerEInvoiceRow = {
  name: string;
  legal_name: string | null;
  email: string | null;
  address_line1: string | null;
  postal_code: string | null;
  city: string | null;
  country_code: string | null;
  vat_id: string | null;
  buyer_reference: string | null;
  electronic_address: string | null;
  electronic_address_scheme: string | null;
  customer_number: string | null;
};

export function rowsToFinanceEInvoiceSource(input: {
  invoice: FinanceInvoiceEInvoiceRow;
  items: FinanceInvoiceItemEInvoiceRow[];
  customer: FinanceCustomerEInvoiceRow | null;
  snapshot: CompanySnapshot;
}): FinanceEInvoiceSource {
  const issueDate = input.invoice.issue_date?.slice(0, 10) ?? input.invoice.created_at.slice(0, 10);
  const customer: FinanceEInvoiceCustomer = input.customer
    ? {
        name: input.customer.name,
        legal_name: input.customer.legal_name,
        email: input.customer.email,
        address_line1: input.customer.address_line1,
        postal_code: input.customer.postal_code,
        city: input.customer.city,
        country_code: input.customer.country_code,
        vat_id: input.customer.vat_id,
        buyer_reference: input.customer.buyer_reference,
        electronic_address: input.customer.electronic_address,
        electronic_address_scheme: input.customer.electronic_address_scheme,
        customer_number: input.customer.customer_number,
      }
    : { name: "Buyer" };

  const items: FinanceEInvoiceItem[] = input.items.map((item) => ({
    position: item.position,
    title: item.title,
    description: item.description?.trim() || item.title || "Item",
    quantity: Number(item.quantity ?? 1),
    unit_price: Number(item.unit_price ?? 0),
    unit_price_cents: item.unit_price_cents,
    tax_rate_bps: item.tax_rate_bps ?? 0,
    unit_code: item.unit_code,
    tax_category_code: item.tax_category_code,
  }));

  return {
    invoice_number: input.invoice.invoice_number,
    issue_date: issueDate,
    due_date: input.invoice.due_date,
    currency_code: input.invoice.currency_code || "EUR",
    subject: input.invoice.subject,
    buyer_reference: input.invoice.buyer_reference,
    subtotal_cents: Number(input.invoice.subtotal_cents ?? 0),
    tax_cents: Number(input.invoice.tax_cents ?? 0),
    total_cents: Number(input.invoice.total_cents ?? 0),
    snapshot: input.snapshot,
    customer,
    items,
  };
}

export async function resolveSnapshotForEInvoice(
  invoice: FinanceInvoiceEInvoiceRow,
): Promise<CompanySnapshot> {
  if (invoice.company_snapshot) {
    const check = validateCompanySnapshot(invoice.company_snapshot);
    if (check.valid) return invoice.company_snapshot;
  }
  return buildCompanySnapshotForConsumer({
    tenantId: invoice.tenant_id,
    consumer: "invoice_pdf",
    legalEntityId: invoice.legal_entity_id,
    locationId: invoice.location_id,
    bankAccountId: invoice.bank_account_id,
    documentCurrencyCode: invoice.currency_code,
  });
}

export async function loadFinanceEInvoiceSource(
  supabase: SupabaseClient,
  invoiceId: string,
): Promise<{ tenantId: string; source: FinanceEInvoiceSource } | null> {
  const { data: inv, error: invErr } = await supabase
    .from("finance_invoices")
    .select(
      "id, tenant_id, customer_id, invoice_number, issue_date, due_date, created_at, currency_code, subject, buyer_reference, subtotal_cents, tax_cents, total_cents, legal_entity_id, location_id, bank_account_id, company_snapshot",
    )
    .eq("id", invoiceId)
    .single();
  if (invErr || !inv) return null;

  const invoice = inv as unknown as FinanceInvoiceEInvoiceRow;

  const { data: itemRows } = await supabase
    .from("finance_invoice_items")
    .select(
      "position, title, description, quantity, unit_price, unit_price_cents, tax_rate_bps, unit_code, tax_category_code",
    )
    .eq("invoice_id", invoiceId)
    .order("position", { ascending: true });

  let customer: FinanceCustomerEInvoiceRow | null = null;
  if (invoice.customer_id) {
    const { data: cust } = await supabase
      .from("finance_customers")
      .select(
        "name, legal_name, email, address_line1, postal_code, city, country_code, vat_id, buyer_reference, electronic_address, electronic_address_scheme, customer_number",
      )
      .eq("id", invoice.customer_id)
      .maybeSingle();
    customer = (cust as FinanceCustomerEInvoiceRow | null) ?? null;
  }

  const snapshot = await resolveSnapshotForEInvoice(invoice);
  return {
    tenantId: invoice.tenant_id,
    source: rowsToFinanceEInvoiceSource({
      invoice,
      items: (itemRows as FinanceInvoiceItemEInvoiceRow[] | null) ?? [],
      customer,
      snapshot,
    }),
  };
}
