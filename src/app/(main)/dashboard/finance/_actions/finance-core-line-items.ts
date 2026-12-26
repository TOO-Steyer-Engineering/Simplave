"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import type { FinanceCoreLineInput } from "@/lib/finance/finance-line-item-totals";
import { loadFinanceDocumentTaxContext } from "@/lib/finance/tax/document-line-tax.server";
import { loadDocumentTaxContext, type DocumentTaxContext } from "@/lib/finance/tax/tax-profiles.server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import {
  addFinanceInvoiceLineItem,
  addOfferLineItem,
  importOfferLineItems,
  deleteAllOfferLineItems,
  addOrderLineItem,
  deleteFinanceInvoiceLineItem,
  deleteOfferLineItem,
  deleteOrderLineItem,
  reorderLineItems,
  updateFinanceInvoiceLineItem,
  updateOfferLineItem,
  updateOrderLineItem,
} from "@/lib/finance/finance-document-items.server";

function revalidateOffer(id: string) {
  revalidatePath("/dashboard/finance/finance-core-offers");
  revalidatePath(`/dashboard/finance/finance-core-offers/${id}`);
}

function revalidateInvoice(id: string) {
  revalidatePath("/dashboard/finance/finance-core-invoices");
  revalidatePath("/dashboard/finance/invoices");
}

/** Zeilen per Ziehen neu ordnen (Angebot, Bestellung, Rechnung). */
export async function reorderLineItemsAction(kind: "offer" | "order" | "invoice", documentId: string, orderedIds: string[]) {
  const result = await reorderLineItems(kind, documentId, orderedIds);
  if (result.ok) {
    if (kind === "offer") revalidateOffer(documentId);
    else if (kind === "invoice") revalidateInvoice(documentId);
    else revalidatePath(`/dashboard/finance/finance-core-orders/${documentId}`);
  }
  return result;
}

export async function deleteAllOfferLineItemsAction(offerId: string) {
  const result = await deleteAllOfferLineItems(offerId);
  if (result.ok) revalidateOffer(offerId);
  return result;
}

export async function addOfferLineItemAction(offerId: string, input: FinanceCoreLineInput) {
  const result = await addOfferLineItem(offerId, input);
  if (result.ok) revalidateOffer(offerId);
  return result;
}

export async function importOfferLineItemsAction(
  offerId: string,
  lines: FinanceCoreLineInput[],
  mode: "append" | "replace" = "append",
) {
  const result = await importOfferLineItems(offerId, lines, mode);
  if (result.ok) revalidateOffer(offerId);
  return result;
}

export async function updateOfferLineItemAction(
  offerId: string,
  itemId: string,
  input: FinanceCoreLineInput,
) {
  const result = await updateOfferLineItem(offerId, itemId, input);
  if (result.ok) revalidateOffer(offerId);
  return result;
}

export async function deleteOfferLineItemAction(offerId: string, itemId: string) {
  const result = await deleteOfferLineItem(offerId, itemId);
  if (result.ok) revalidateOffer(offerId);
  return result;
}

export async function addFinanceInvoiceLineItemAction(invoiceId: string, input: FinanceCoreLineInput) {
  const result = await addFinanceInvoiceLineItem(invoiceId, input);
  if (result.ok) revalidateInvoice(invoiceId);
  return result;
}

export async function updateFinanceInvoiceLineItemAction(
  invoiceId: string,
  itemId: string,
  input: FinanceCoreLineInput,
) {
  const result = await updateFinanceInvoiceLineItem(invoiceId, itemId, input);
  if (result.ok) revalidateInvoice(invoiceId);
  return result;
}

export async function deleteFinanceInvoiceLineItemAction(invoiceId: string, itemId: string) {
  const result = await deleteFinanceInvoiceLineItem(invoiceId, itemId);
  if (result.ok) revalidateInvoice(invoiceId);
  return result;
}

function revalidateOrder(id: string) {
  revalidatePath("/dashboard/finance/finance-core-orders");
  revalidatePath(`/dashboard/finance/finance-core-orders/${id}`);
}

export async function addOrderLineItemAction(orderId: string, input: FinanceCoreLineInput) {
  const result = await addOrderLineItem(orderId, input);
  if (result.ok) revalidateOrder(orderId);
  return result;
}

export async function updateOrderLineItemAction(
  orderId: string,
  itemId: string,
  input: FinanceCoreLineInput,
) {
  const result = await updateOrderLineItem(orderId, itemId, input);
  if (result.ok) revalidateOrder(orderId);
  return result;
}

export async function deleteOrderLineItemAction(orderId: string, itemId: string) {
  const result = await deleteOrderLineItem(orderId, itemId);
  if (result.ok) revalidateOrder(orderId);
  return result;
}

export type LineTaxRef = { kind: "offer" | "order" | "invoice" | "legacy_invoice"; id: string };

/** Sätze des Firmenprofils und Vorschlag für den Kunden des Belegs (Positions-Editor). */
export async function loadLineTaxOptionsAction(ref: LineTaxRef): Promise<DocumentTaxContext> {
  const supabase = await createClient();
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  if (ref.kind !== "legacy_invoice") {
    return loadFinanceDocumentTaxContext(supabase, ref.kind, ref.id);
  }
  const { data: invoice } = await supabase
    .from("finance_invoices")
    .select("customer_id")
    .eq("id", ref.id)
    .maybeSingle();
  const { data: customer } = invoice?.customer_id
    ? await supabase.from("finance_customers").select("country_code, vat_id").eq("id", invoice.customer_id).maybeSingle()
    : { data: null };
  return loadDocumentTaxContext(
    supabase,
    customer ? { countryCode: (customer.country_code as string | null) ?? null, vatId: (customer.vat_id as string | null) ?? null } : null,
  );
}
