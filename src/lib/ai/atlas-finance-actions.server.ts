import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  FinanceOfferActionRow,
  FinanceOrderActionRow,
} from "@/lib/ai/atlas-finance-actions";

async function resolveCanonicalCustomerId(
  supabase: SupabaseClient,
  tenantId: string,
  customerId: string,
  customerName?: string | null,
): Promise<string> {
  const { data: direct } = await supabase
    .from("finance_customers")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("id", customerId)
    .maybeSingle();
  if (direct?.id) return direct.id as string;

  if (customerName?.trim()) {
    const { data: byName } = await supabase
      .from("finance_customers")
      .select("id")
      .eq("tenant_id", tenantId)
      .ilike("name", customerName.trim())
      .limit(1)
      .maybeSingle();
    if (byName?.id) return byName.id as string;
  }

  return customerId;
}

export async function loadOfferActionRows(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<FinanceOfferActionRow[]> {
  const { data, error } = await supabase
    .schema("finance")
    .from("offers")
    .select(
      "id, offer_number, status, valid_until, total_gross_minor, currency_code, customer_id, customers(name)",
    )
    .eq("tenant_id", tenantId)
    .in("status", ["draft", "sent"])
    .order("valid_until", { ascending: true, nullsFirst: false })
    .limit(12);

  if (error || !data?.length) return [];

  const rows: FinanceOfferActionRow[] = [];
  for (const raw of data) {
    const row = raw as {
      id: string;
      offer_number: string;
      status: string;
      valid_until: string | null;
      total_gross_minor: number;
      currency_code: string;
      customer_id: string;
      customers: { name: string } | { name: string }[] | null;
    };
    const cust = Array.isArray(row.customers) ? row.customers[0] : row.customers;
    const customerName = cust?.name ?? "Unbekannter Kunde";
    const canonicalId = await resolveCanonicalCustomerId(
      supabase,
      tenantId,
      row.customer_id,
      customerName,
    );
    rows.push({
      id: row.id,
      offerNumber: row.offer_number,
      customerId: canonicalId,
      customerName,
      status: row.status,
      validUntil: row.valid_until,
      totalGrossMinor: row.total_gross_minor,
      currencyCode: row.currency_code,
    });
  }
  return rows;
}

export async function loadOrderActionRows(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<FinanceOrderActionRow[]> {
  const { data, error } = await supabase
    .schema("finance")
    .from("orders")
    .select("id, order_number, status, order_date, total_gross_minor, currency_code, customer_id, customers(name)")
    .eq("tenant_id", tenantId)
    .eq("status", "open")
    .order("order_date", { ascending: true, nullsFirst: false })
    .limit(12);

  if (error || !data?.length) return [];

  const rows: FinanceOrderActionRow[] = [];
  for (const raw of data) {
    const row = raw as {
      id: string;
      order_number: string;
      status: string;
      order_date: string | null;
      total_gross_minor: number;
      currency_code: string;
      customer_id: string;
      customers: { name: string } | { name: string }[] | null;
    };
    const cust = Array.isArray(row.customers) ? row.customers[0] : row.customers;
    const customerName = cust?.name ?? "Unbekannter Kunde";
    const canonicalId = await resolveCanonicalCustomerId(supabase, tenantId, row.customer_id, customerName);
    rows.push({
      id: row.id,
      orderNumber: row.order_number,
      customerId: canonicalId,
      rawCustomerId: row.customer_id,
      customerName,
      orderDate: row.order_date,
      totalGrossMinor: row.total_gross_minor,
      currencyCode: row.currency_code,
    });
  }
  return rows;
}
