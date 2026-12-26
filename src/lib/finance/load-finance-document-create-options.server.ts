import type { SupabaseClient } from "@supabase/supabase-js";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";

type Options = {
  customers?: boolean;
  offers?: boolean;
  orders?: boolean;
  invoices?: boolean;
};

export async function loadFinanceDocumentCreateOptions(
  supabase: SupabaseClient,
  opts: Options = { customers: true },
): Promise<FinanceDocumentCreateFormOptions> {
  const result: FinanceDocumentCreateFormOptions = { customers: [] };

  if (opts.customers !== false) {
    const { data } = await supabase
      .schema("finance")
      .from("customers")
      .select("id, name, customer_number")
      .eq("status", "active")
      .order("name");
    result.customers = (data ?? []).map((c) => ({
      id: c.id as string,
      name: c.name as string,
      customer_number: (c.customer_number as string | null) ?? null,
    }));
  }

  if (opts.offers) {
    const { data } = await supabase
      .schema("finance")
      .from("offers")
      .select("id, offer_number, customer_id, subject")
      .order("created_at", { ascending: false })
      .limit(100);
    result.offers = (data ?? []).map((o) => ({
      id: o.id as string,
      offer_number: o.offer_number as string,
      customer_id: (o.customer_id as string | null) ?? null,
      subject: (o.subject as string | null) ?? null,
    }));
  }

  if (opts.orders) {
    const { data } = await supabase
      .schema("finance")
      .from("orders")
      .select("id, order_number, customer_id, subject")
      .order("created_at", { ascending: false })
      .limit(100);
    result.orders = (data ?? []).map((o) => ({
      id: o.id as string,
      order_number: o.order_number as string,
      customer_id: o.customer_id as string | null,
      subject: (o.subject as string | null) ?? null,
    }));
  }

  if (opts.invoices) {
    const { data } = await supabase
      .schema("finance")
      .from("invoices")
      .select("id, invoice_number, customer_id, subject")
      .order("created_at", { ascending: false })
      .limit(100);
    result.invoices = (data ?? []).map((inv) => ({
      id: inv.id as string,
      invoice_number: inv.invoice_number as string,
      customer_id: inv.customer_id as string | null,
      subject: (inv.subject as string | null) ?? null,
    }));
  }

  return result;
}
