import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { loadDocumentTaxContext, type DocumentTaxContext, type TaxRateOption } from "./tax-profiles.server";

export type FinanceDocKind = "offer" | "order" | "invoice";

export const FINANCE_DOC_TABLES: Record<
  FinanceDocKind,
  { header: "offers" | "orders" | "invoices"; items: "offer_items" | "order_items" | "invoice_items"; fk: "offer_id" | "order_id" | "invoice_id" }
> = {
  offer: { header: "offers", items: "offer_items", fk: "offer_id" },
  order: { header: "orders", items: "order_items", fk: "order_id" },
  invoice: { header: "invoices", items: "invoice_items", fk: "invoice_id" },
};

export type LineTaxFields = {
  tax_rate_id: string | null;
  tax_rate_bps: number;
  tax_category_code: string | null;
  tax_minor: number;
};

/** Steuerland und USt-IdNr des Kunden eines Belegs im Finanzkern. */
export async function loadDocumentCustomerTax(
  supabase: SupabaseClient,
  kind: FinanceDocKind,
  documentId: string,
): Promise<{ countryCode: string | null; vatId: string | null } | null> {
  const { data: header } = await supabase
    .schema("finance")
    .from(FINANCE_DOC_TABLES[kind].header)
    .select("customer_id")
    .eq("id", documentId)
    .maybeSingle();
  const customerId = (header as { customer_id?: string | null } | null)?.customer_id;
  if (!customerId) return null;
  const { data: customer } = await supabase
    .schema("finance")
    .from("customers")
    .select("tax_domicile_country_code, vat_id")
    .eq("id", customerId)
    .maybeSingle();
  if (!customer) return null;
  return {
    countryCode: (customer.tax_domicile_country_code as string | null) ?? null,
    vatId: (customer.vat_id as string | null) ?? null,
  };
}

export async function loadFinanceDocumentTaxContext(
  supabase: SupabaseClient,
  kind: FinanceDocKind,
  documentId: string,
): Promise<DocumentTaxContext> {
  return loadDocumentTaxContext(supabase, await loadDocumentCustomerTax(supabase, kind, documentId));
}

/**
 * Satz für eine Position: gewählter Satz (muss zum Firmenprofil gehören), sonst der
 * Vorschlag für den Kunden. Kleinunternehmer: immer 0 % mit Kategorie E.
 * Ohne Steuerprofil bleibt es bei 0 % (wie bisher), bis eines angelegt ist.
 */
export function pickLineTax(
  ctx: DocumentTaxContext,
  taxRateId: string | null | undefined,
  netMinor: number,
  fallbackRateBps?: number | null,
): { ok: true; fields: LineTaxFields } | { ok: false; error: string } {
  if (ctx.smallBusiness) {
    return { ok: true, fields: { tax_rate_id: null, tax_rate_bps: 0, tax_category_code: "E", tax_minor: 0 } };
  }
  let rate: TaxRateOption | undefined;
  if (taxRateId) {
    rate = ctx.rates.find((r) => r.id === taxRateId);
    if (!rate) return { ok: false, error: "tax_rate_invalid" };
  } else if (fallbackRateBps != null) {
    rate = ctx.rates.find((r) => r.rateBp === fallbackRateBps && (r.category === "S" || r.category === "AA"));
  }
  rate ??= ctx.rates.find((r) => r.id === ctx.suggestedRateId);
  if (!rate) {
    return { ok: true, fields: { tax_rate_id: null, tax_rate_bps: 0, tax_category_code: null, tax_minor: 0 } };
  }
  return {
    ok: true,
    fields: {
      tax_rate_id: rate.id,
      tax_rate_bps: rate.rateBp,
      tax_category_code: rate.category,
      tax_minor: Math.round((netMinor * rate.rateBp) / 10_000),
    },
  };
}

/** Kopfsummen aus den gespeicherten Positionen; Steuerhinweis für den Druck. */
export async function recomputeDocumentTotals(
  supabase: SupabaseClient,
  kind: FinanceDocKind,
  documentId: string,
): Promise<void> {
  const tables = FINANCE_DOC_TABLES[kind];
  const [{ data: items }, ctx] = await Promise.all([
    supabase
      .schema("finance")
      .from(tables.items)
      .select("total_net_minor, tax_minor, tax_rate_id")
      .eq(tables.fk, documentId),
    loadFinanceDocumentTaxContext(supabase, kind, documentId),
  ]);
  const rows = (items ?? []) as { total_net_minor: number | null; tax_minor: number | null; tax_rate_id: string | null }[];
  const net = rows.reduce((sum, row) => sum + Number(row.total_net_minor ?? 0), 0);
  const tax = rows.reduce((sum, row) => sum + Number(row.tax_minor ?? 0), 0);
  const usedRateIds = new Set(rows.map((row) => row.tax_rate_id).filter(Boolean));
  const notes = ctx.smallBusiness
    ? [ctx.smallBusinessNote ?? ""]
    : [...new Set(ctx.rates.filter((r) => usedRateIds.has(r.id)).map((r) => r.invoiceNote ?? ""))];
  const taxNote = notes.map((n) => n.trim()).filter(Boolean).join("\n") || null;

  await supabase
    .schema("finance")
    .from(tables.header)
    .update({
      total_net_minor: net,
      total_tax_minor: tax,
      total_gross_minor: net + tax,
      tax_profile_id: ctx.profileId,
      tax_note: taxNote,
    })
    .eq("id", documentId);
}
