"use server";

import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import type { LineItemSlot } from "@/lib/ai/document-task-types";
import { rememberLineCatalogLabel } from "@/lib/finance/finance-line-catalog.server";
import {
  FINANCE_DOC_TABLES,
  loadFinanceDocumentTaxContext,
  pickLineTax,
  recomputeDocumentTotals,
  type FinanceDocKind,
} from "@/lib/finance/tax/document-line-tax.server";
import {
  invoiceLinesAreEditable,
  lineNetMinor,
  offerLinesAreEditable,
  orderLinesAreEditable,
  isFinanceLineType,
  sumDocumentLineTotals,
  type FinanceCoreLineInput,
} from "@/lib/finance/finance-line-item-totals";

async function financeClient() {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("unauthorized");
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  if (!profile?.tenant_id) throw new Error("no_tenant");
  return { supabase, tenantId: profile.tenant_id as string };
}

function slotToAmounts(item: LineItemSlot) {
  return {
    quantity: item.quantity,
    unitPriceMinor: Math.round(item.unit_price_net * 100),
    taxRateBps: item.tax_rate_bps ?? 0,
  };
}

function slotNetMinor(item: LineItemSlot): number {
  return lineNetMinor(slotToAmounts(item));
}

type FinanceSupabase = Awaited<ReturnType<typeof financeClient>>["supabase"];

/**
 * Steuerfelder einer Position. Ohne gewählten Satz gilt bei einer bestehenden Position ihr
 * bisheriger Satz, bei einer neuen der Vorschlag für den Kunden.
 */
async function lineTaxFor(
  supabase: FinanceSupabase,
  kind: FinanceDocKind,
  documentId: string,
  netMinor: number,
  taxRateId: string | null | undefined,
  existingItemId?: string,
) {
  const ctx = await loadFinanceDocumentTaxContext(supabase, kind, documentId);
  let rateId = taxRateId;
  if (rateId === undefined && existingItemId) {
    const { data } = await supabase
      .schema("finance")
      .from(FINANCE_DOC_TABLES[kind].items)
      .select("tax_rate_id")
      .eq("id", existingItemId)
      .maybeSingle();
    const stored = (data as { tax_rate_id?: string | null } | null)?.tax_rate_id ?? null;
    rateId = stored && ctx.rates.some((r) => r.id === stored) ? stored : undefined;
  }
  return pickLineTax(ctx, rateId, netMinor);
}

/** KI-Positionen: Satz aus dem Profil mit gleichem Prozentsatz, sonst Vorschlag. */
async function slotTaxRows(supabase: FinanceSupabase, kind: FinanceDocKind, documentId: string, items: LineItemSlot[]) {
  const ctx = await loadFinanceDocumentTaxContext(supabase, kind, documentId);
  return items.map((item) => {
    const picked = pickLineTax(ctx, undefined, slotNetMinor(item), item.tax_rate_bps ?? null);
    return picked.ok ? picked.fields : { tax_rate_id: null, tax_rate_bps: 0, tax_category_code: null, tax_minor: 0 };
  });
}

export async function addOfferItems(
  offerId: string,
  items: LineItemSlot[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, tenantId } = await financeClient();
    const start = await nextItemPosition(supabase, "offer_items", "offer_id", offerId);
    const taxRows = await slotTaxRows(supabase, "offer", offerId, items);
    const rows = items.map((item, idx) => ({
      ...taxRows[idx],
      tenant_id: tenantId,
      offer_id: offerId,
      position: start + idx,
      title: item.description.slice(0, 120),
      description: item.description,
      quantity: item.quantity,
      unit: item.unit ?? null,
      unit_price_minor: Math.round(item.unit_price_net * 100),
      total_net_minor: slotNetMinor(item),
    }));

    const { error } = await supabase.schema("finance").from("offer_items").insert(rows);
    if (error) return { ok: false, error: error.message };
    await recomputeOfferTotals(offerId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "insert_failed" };
  }
}

async function nextItemPosition(
  supabase: Awaited<ReturnType<typeof financeClient>>["supabase"],
  table: "offer_items" | "invoice_items" | "order_items",
  fk: "offer_id" | "invoice_id" | "order_id",
  documentId: string,
): Promise<number> {
  const { data } = await supabase
    .schema("finance")
    .from(table)
    .select("position")
    .eq(fk, documentId)
    .order("position", { ascending: false })
    .limit(1);
  const max = Number(data?.[0]?.position ?? 0);
  return Number.isFinite(max) ? max + 1 : 1;
}

export async function recomputeOfferTotals(offerId: string): Promise<void> {
  const { supabase } = await financeClient();
  await recomputeDocumentTotals(supabase, "offer", offerId);
}

/** Steuerfelder für Zeilen ohne Preis (Überschrift, Text, Leerzeile, Zwischensumme). */
const NO_LINE_TAX = {
  ok: true as const,
  fields: { tax_rate_id: null, tax_rate_bps: 0, tax_category_code: null, tax_minor: 0 },
};

function parseLineInput(input: FinanceCoreLineInput) {
  const lineType = isFinanceLineType(input.lineType) ? input.lineType : "item";
  if (lineType !== "item") {
    const text = (input.description ?? "").trim().slice(0, 2000);
    if ((lineType === "heading" || lineType === "text") && !text) {
      return { ok: false as const, error: "description_required" };
    }
    return {
      ok: true as const,
      lineType,
      title: text.slice(0, 120),
      description: text,
      details: null,
      quantity: 0,
      unit: null,
      unitPriceMinor: 0,
      totalNetMinor: 0,
    };
  }
  const description = input.description.trim();
  const quantity = Number(input.quantity);
  const unitPriceNet = Number(input.unitPriceNet);
  if (!description) return { ok: false as const, error: "description_required" };
  if (!Number.isFinite(quantity) || quantity <= 0) return { ok: false as const, error: "invalid_quantity" };
  if (!Number.isFinite(unitPriceNet) || unitPriceNet < 0) return { ok: false as const, error: "invalid_unit_price" };
  const unitPriceMinor = Math.round(unitPriceNet * 100);
  const totalNetMinor = lineNetMinor({ quantity, unitPriceMinor, taxRateBps: 0 });
  return {
    ok: true as const,
    lineType,
    title: description.slice(0, 120),
    description,
    details: input.details?.trim().slice(0, 4000) || null,
    quantity,
    unit: input.unit?.trim() || null,
    unitPriceMinor,
    totalNetMinor,
  };
}

async function assertOfferEditable(
  supabase: Awaited<ReturnType<typeof financeClient>>["supabase"],
  offerId: string,
  tenantId: string,
) {
  const { data: offer } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, tenant_id, status")
    .eq("id", offerId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!offer) return { ok: false as const, error: "not_found" };
  if (!offerLinesAreEditable(String(offer.status))) return { ok: false as const, error: "not_editable" };
  return { ok: true as const };
}

async function assertFinanceInvoiceEditable(
  supabase: Awaited<ReturnType<typeof financeClient>>["supabase"],
  invoiceId: string,
  tenantId: string,
) {
  const { data: invoice } = await supabase
    .schema("finance")
    .from("invoices")
    .select("id, tenant_id, status")
    .eq("id", invoiceId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!invoice) return { ok: false as const, error: "not_found" };
  if (!invoiceLinesAreEditable(String(invoice.status))) return { ok: false as const, error: "not_editable" };
  return { ok: true as const };
}

export async function addOfferLineItem(
  offerId: string,
  input: FinanceCoreLineInput,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const parsed = parseLineInput(input);
    if (!parsed.ok) return parsed;
    const { supabase, tenantId } = await financeClient();
    const gate = await assertOfferEditable(supabase, offerId, tenantId);
    if (!gate.ok) return gate;
    const position = await nextItemPosition(supabase, "offer_items", "offer_id", offerId);
    const tax = parsed.lineType === "item" ? await lineTaxFor(supabase, "offer", offerId, parsed.totalNetMinor, input.taxRateId) : NO_LINE_TAX;
    if (!tax.ok) return tax;
    const { data, error } = await supabase
      .schema("finance")
      .from("offer_items")
      .insert({
        ...tax.fields,
        tenant_id: tenantId,
        offer_id: offerId,
        position,
        title: parsed.title,
        description: parsed.description,
        line_type: parsed.lineType,
        details: parsed.details,
        quantity: parsed.quantity,
        unit: parsed.unit,
        unit_price_minor: parsed.unitPriceMinor,
        total_net_minor: parsed.totalNetMinor,
      })
      .select("id")
      .single();
    if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };
    await rememberLineCatalogLabel(supabase, tenantId, "unit", parsed.unit ?? "");
    await recomputeOfferTotals(offerId);
    return { ok: true, id: data.id as string };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "insert_failed" };
  }
}

export async function importOfferLineItems(
  offerId: string,
  lines: FinanceCoreLineInput[],
  /** replace: vorhandene Positionen vorher entfernen; append: hinten anhängen. */
  mode: "append" | "replace" = "append",
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    if (lines.length === 0) return { ok: false, error: "empty" };
    if (lines.length > 200) return { ok: false, error: "too_many" };
    const parsed = [];
    for (const line of lines) {
      const next = parseLineInput(line);
      if (!next.ok) return next;
      parsed.push(next);
    }
    const { supabase, tenantId } = await financeClient();
    const gate = await assertOfferEditable(supabase, offerId, tenantId);
    if (!gate.ok) return gate;
    if (mode === "replace") {
      const { error: clearError } = await supabase
        .schema("finance")
        .from("offer_items")
        .delete()
        .eq("offer_id", offerId)
        .eq("tenant_id", tenantId);
      if (clearError) return { ok: false, error: clearError.message };
    }
    const start = await nextItemPosition(supabase, "offer_items", "offer_id", offerId);
    const taxes: Record<string, unknown>[] = [];
    for (const [index, line] of parsed.entries()) {
      const tax = line.lineType === "item" ? await lineTaxFor(supabase, "offer", offerId, line.totalNetMinor, lines[index]?.taxRateId) : NO_LINE_TAX;
      if (!tax.ok) return tax;
      taxes.push(tax.fields);
    }
    const { error } = await supabase
      .schema("finance")
      .from("offer_items")
      .insert(
        parsed.map((line, index) => ({
          ...taxes[index],
          tenant_id: tenantId,
          offer_id: offerId,
          position: start + index,
          title: line.title,
          description: line.description,
          line_type: line.lineType,
          details: line.details,
          quantity: line.quantity,
          unit: line.unit,
          unit_price_minor: line.unitPriceMinor,
          total_net_minor: line.totalNetMinor,
        })),
      );
    if (error) return { ok: false, error: error.message };
    await recomputeOfferTotals(offerId);
    return { ok: true, count: parsed.length };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "insert_failed" };
  }
}

export async function updateOfferLineItem(
  offerId: string,
  itemId: string,
  input: FinanceCoreLineInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const parsed = parseLineInput(input);
    if (!parsed.ok) return parsed;
    const { supabase, tenantId } = await financeClient();
    const gate = await assertOfferEditable(supabase, offerId, tenantId);
    if (!gate.ok) return gate;
    const tax = parsed.lineType === "item" ? await lineTaxFor(supabase, "offer", offerId, parsed.totalNetMinor, input.taxRateId, itemId) : NO_LINE_TAX;
    if (!tax.ok) return tax;
    const { error } = await supabase
      .schema("finance")
      .from("offer_items")
      .update({
        ...tax.fields,
        title: parsed.title,
        description: parsed.description,
        line_type: parsed.lineType,
        ...(input.details !== undefined ? { details: parsed.details } : {}),
        quantity: parsed.quantity,
        unit: parsed.unit,
        unit_price_minor: parsed.unitPriceMinor,
        total_net_minor: parsed.totalNetMinor,
      })
      .eq("id", itemId)
      .eq("offer_id", offerId)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
    await rememberLineCatalogLabel(supabase, tenantId, "unit", parsed.unit ?? "");
    await recomputeOfferTotals(offerId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "update_failed" };
  }
}

export async function deleteOfferLineItem(
  offerId: string,
  itemId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, tenantId } = await financeClient();
    const gate = await assertOfferEditable(supabase, offerId, tenantId);
    if (!gate.ok) return gate;
    const { error } = await supabase
      .schema("finance")
      .from("offer_items")
      .delete()
      .eq("id", itemId)
      .eq("offer_id", offerId)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
    await recomputeOfferTotals(offerId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "delete_failed" };
  }
}

/** Alle Positionen eines Angebots entfernen (nur Entwurf/Anfrage). */
export async function deleteAllOfferLineItems(offerId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, tenantId } = await financeClient();
    const gate = await assertOfferEditable(supabase, offerId, tenantId);
    if (!gate.ok) return gate;
    const { error } = await supabase
      .schema("finance")
      .from("offer_items")
      .delete()
      .eq("offer_id", offerId)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
    await recomputeOfferTotals(offerId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "delete_failed" };
  }
}

export async function countOfferLineItems(offerId: string): Promise<number> {
  const { supabase } = await financeClient();
  const { count } = await supabase
    .schema("finance")
    .from("offer_items")
    .select("id", { count: "exact", head: true })
    .eq("offer_id", offerId);
  return count ?? 0;
}

export async function addFinanceInvoiceItems(
  invoiceId: string,
  items: LineItemSlot[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, tenantId } = await financeClient();
    const start = await nextItemPosition(supabase, "invoice_items", "invoice_id", invoiceId);
    const taxRows = await slotTaxRows(supabase, "invoice", invoiceId, items);
    const rows = items.map((item, idx) => ({
      ...taxRows[idx],
      tenant_id: tenantId,
      invoice_id: invoiceId,
      position: start + idx,
      title: item.description.slice(0, 120),
      description: item.description,
      quantity: item.quantity,
      unit: item.unit ?? null,
      unit_price_minor: Math.round(item.unit_price_net * 100),
      total_net_minor: slotNetMinor(item),
    }));

    const { error } = await supabase.schema("finance").from("invoice_items").insert(rows);
    if (error) return { ok: false, error: error.message };
    await recomputeFinanceInvoiceTotals(invoiceId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "insert_failed" };
  }
}

export async function recomputeFinanceInvoiceTotals(invoiceId: string): Promise<void> {
  const { supabase } = await financeClient();
  await recomputeDocumentTotals(supabase, "invoice", invoiceId);
}

export async function addFinanceInvoiceLineItem(
  invoiceId: string,
  input: FinanceCoreLineInput,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const parsed = parseLineInput(input);
    if (!parsed.ok) return parsed;
    const { supabase, tenantId } = await financeClient();
    const gate = await assertFinanceInvoiceEditable(supabase, invoiceId, tenantId);
    if (!gate.ok) return gate;
    const position = await nextItemPosition(supabase, "invoice_items", "invoice_id", invoiceId);
    const tax = parsed.lineType === "item" ? await lineTaxFor(supabase, "invoice", invoiceId, parsed.totalNetMinor, input.taxRateId) : NO_LINE_TAX;
    if (!tax.ok) return tax;
    const { data, error } = await supabase
      .schema("finance")
      .from("invoice_items")
      .insert({
        ...tax.fields,
        tenant_id: tenantId,
        invoice_id: invoiceId,
        position,
        title: parsed.title,
        description: parsed.description,
        line_type: parsed.lineType,
        details: parsed.details,
        quantity: parsed.quantity,
        unit: parsed.unit,
        unit_price_minor: parsed.unitPriceMinor,
        total_net_minor: parsed.totalNetMinor,
      })
      .select("id")
      .single();
    if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };
    await rememberLineCatalogLabel(supabase, tenantId, "unit", parsed.unit ?? "");
    await recomputeFinanceInvoiceTotals(invoiceId);
    return { ok: true, id: data.id as string };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "insert_failed" };
  }
}

export async function updateFinanceInvoiceLineItem(
  invoiceId: string,
  itemId: string,
  input: FinanceCoreLineInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const parsed = parseLineInput(input);
    if (!parsed.ok) return parsed;
    const { supabase, tenantId } = await financeClient();
    const gate = await assertFinanceInvoiceEditable(supabase, invoiceId, tenantId);
    if (!gate.ok) return gate;
    const tax = parsed.lineType === "item" ? await lineTaxFor(supabase, "invoice", invoiceId, parsed.totalNetMinor, input.taxRateId, itemId) : NO_LINE_TAX;
    if (!tax.ok) return tax;
    const { error } = await supabase
      .schema("finance")
      .from("invoice_items")
      .update({
        ...tax.fields,
        title: parsed.title,
        description: parsed.description,
        line_type: parsed.lineType,
        ...(input.details !== undefined ? { details: parsed.details } : {}),
        quantity: parsed.quantity,
        unit: parsed.unit,
        unit_price_minor: parsed.unitPriceMinor,
        total_net_minor: parsed.totalNetMinor,
      })
      .eq("id", itemId)
      .eq("invoice_id", invoiceId)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
    await rememberLineCatalogLabel(supabase, tenantId, "unit", parsed.unit ?? "");
    await recomputeFinanceInvoiceTotals(invoiceId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "update_failed" };
  }
}

export async function deleteFinanceInvoiceLineItem(
  invoiceId: string,
  itemId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, tenantId } = await financeClient();
    const gate = await assertFinanceInvoiceEditable(supabase, invoiceId, tenantId);
    if (!gate.ok) return gate;
    const { error } = await supabase
      .schema("finance")
      .from("invoice_items")
      .delete()
      .eq("id", itemId)
      .eq("invoice_id", invoiceId)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
    await recomputeFinanceInvoiceTotals(invoiceId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "delete_failed" };
  }
}

async function assertOrderEditable(
  supabase: Awaited<ReturnType<typeof financeClient>>["supabase"],
  orderId: string,
  tenantId: string,
) {
  const { data: order } = await supabase
    .schema("finance")
    .from("orders")
    .select("id, tenant_id, status")
    .eq("id", orderId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!order) return { ok: false as const, error: "not_found" };
  if (!orderLinesAreEditable(String(order.status))) return { ok: false as const, error: "not_editable" };
  return { ok: true as const };
}

export async function recomputeOrderTotals(orderId: string): Promise<void> {
  const { supabase } = await financeClient();
  await recomputeDocumentTotals(supabase, "order", orderId);
}

export async function copyOfferItemsToOrder(offerId: string, orderId: string): Promise<void> {
  const { supabase, tenantId } = await financeClient();
  const { data: items } = await supabase
    .schema("finance")
    .from("offer_items")
    .select("position, line_type, title, description, details, quantity, unit, unit_price_minor, total_net_minor, tax_rate_id, tax_rate_bps, tax_category_code, tax_minor")
    .eq("offer_id", offerId)
    .order("position");
  if (!items?.length) return;
  await supabase.schema("finance").from("order_items").insert(
    items.map((item) => ({
      tenant_id: tenantId,
      order_id: orderId,
      position: item.position,
      title: item.title,
      description: item.description,
      details: item.details,
      line_type: item.line_type ?? "item",
      quantity: item.quantity,
      unit: item.unit,
      unit_price_minor: item.unit_price_minor,
      total_net_minor: item.total_net_minor,
      tax_rate_id: item.tax_rate_id,
      tax_rate_bps: item.tax_rate_bps,
      tax_category_code: item.tax_category_code,
      tax_minor: item.tax_minor,
    })),
  );
  await recomputeOrderTotals(orderId);
}

export async function copyOrderItemsToInvoice(orderId: string, invoiceId: string): Promise<void> {
  const { supabase, tenantId } = await financeClient();
  const { data: items } = await supabase
    .schema("finance")
    .from("order_items")
    .select("position, line_type, title, description, details, quantity, unit, unit_price_minor, total_net_minor, tax_rate_id, tax_rate_bps, tax_category_code, tax_minor")
    .eq("order_id", orderId)
    .order("position");
  if (!items?.length) return;
  await supabase.schema("finance").from("invoice_items").insert(
    items.map((item) => ({
      tenant_id: tenantId,
      invoice_id: invoiceId,
      position: item.position,
      title: item.title,
      description: item.description,
      details: item.details,
      line_type: item.line_type ?? "item",
      quantity: item.quantity,
      unit: item.unit,
      unit_price_minor: item.unit_price_minor,
      total_net_minor: item.total_net_minor,
      tax_rate_id: item.tax_rate_id,
      tax_rate_bps: item.tax_rate_bps,
      tax_category_code: item.tax_category_code,
      tax_minor: item.tax_minor,
    })),
  );
  await recomputeFinanceInvoiceTotals(invoiceId);
}

export async function addOrderLineItem(
  orderId: string,
  input: FinanceCoreLineInput,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const parsed = parseLineInput(input);
    if (!parsed.ok) return parsed;
    const { supabase, tenantId } = await financeClient();
    const gate = await assertOrderEditable(supabase, orderId, tenantId);
    if (!gate.ok) return gate;
    const position = await nextItemPosition(supabase, "order_items", "order_id", orderId);
    const tax = parsed.lineType === "item" ? await lineTaxFor(supabase, "order", orderId, parsed.totalNetMinor, input.taxRateId) : NO_LINE_TAX;
    if (!tax.ok) return tax;
    const { data, error } = await supabase
      .schema("finance")
      .from("order_items")
      .insert({
        ...tax.fields,
        tenant_id: tenantId,
        order_id: orderId,
        position,
        title: parsed.title,
        description: parsed.description,
        line_type: parsed.lineType,
        details: parsed.details,
        quantity: parsed.quantity,
        unit: parsed.unit,
        unit_price_minor: parsed.unitPriceMinor,
        total_net_minor: parsed.totalNetMinor,
      })
      .select("id")
      .single();
    if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };
    await rememberLineCatalogLabel(supabase, tenantId, "unit", parsed.unit ?? "");
    await recomputeOrderTotals(orderId);
    return { ok: true, id: data.id as string };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "insert_failed" };
  }
}

export async function updateOrderLineItem(
  orderId: string,
  itemId: string,
  input: FinanceCoreLineInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const parsed = parseLineInput(input);
    if (!parsed.ok) return parsed;
    const { supabase, tenantId } = await financeClient();
    const gate = await assertOrderEditable(supabase, orderId, tenantId);
    if (!gate.ok) return gate;
    const tax = parsed.lineType === "item" ? await lineTaxFor(supabase, "order", orderId, parsed.totalNetMinor, input.taxRateId, itemId) : NO_LINE_TAX;
    if (!tax.ok) return tax;
    const { error } = await supabase
      .schema("finance")
      .from("order_items")
      .update({
        ...tax.fields,
        title: parsed.title,
        description: parsed.description,
        line_type: parsed.lineType,
        ...(input.details !== undefined ? { details: parsed.details } : {}),
        quantity: parsed.quantity,
        unit: parsed.unit,
        unit_price_minor: parsed.unitPriceMinor,
        total_net_minor: parsed.totalNetMinor,
      })
      .eq("id", itemId)
      .eq("order_id", orderId)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
    await rememberLineCatalogLabel(supabase, tenantId, "unit", parsed.unit ?? "");
    await recomputeOrderTotals(orderId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "update_failed" };
  }
}

export async function deleteOrderLineItem(
  orderId: string,
  itemId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, tenantId } = await financeClient();
    const gate = await assertOrderEditable(supabase, orderId, tenantId);
    if (!gate.ok) return gate;
    const { error } = await supabase
      .schema("finance")
      .from("order_items")
      .delete()
      .eq("id", itemId)
      .eq("order_id", orderId)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
    await recomputeOrderTotals(orderId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "delete_failed" };
  }
}

export async function updateOrderTotalsFromItems(
  orderId: string,
  items: LineItemSlot[]
): Promise<void> {
  const totals = sumDocumentLineTotals(items.map(slotToAmounts));
  const { supabase } = await financeClient();
  await supabase
    .schema("finance")
    .from("orders")
    .update({
      total_net_minor: totals.netMinor,
      total_tax_minor: totals.taxMinor,
      total_gross_minor: totals.grossMinor,
    })
    .eq("id", orderId);
}

export async function addCreditNoteTotals(
  creditNoteId: string,
  items: LineItemSlot[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const totals = sumDocumentLineTotals(items.map(slotToAmounts));
    const { supabase } = await financeClient();
    const { error } = await supabase
      .schema("finance")
      .from("credit_notes")
      .update({ total_net_minor: totals.netMinor, total_gross_minor: totals.grossMinor })
      .eq("id", creditNoteId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "update_failed" };
  }
}

/** Positionen neu ordnen (Ziehen im Editor): Reihenfolge der IDs wird zur Positionsnummer. */
export async function reorderLineItems(
  kind: "offer" | "order" | "invoice",
  documentId: string,
  orderedIds: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, tenantId } = await financeClient();
    const table = FINANCE_DOC_TABLES[kind];
    const header = kind === "offer" ? "offers" : kind === "order" ? "orders" : "invoices";
    const { data: doc } = await supabase
      .schema("finance")
      .from(header)
      .select("status")
      .eq("id", documentId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (!doc) return { ok: false, error: "not_found" };
    const status = String((doc as { status: string }).status);
    const editable =
      kind === "offer" ? offerLinesAreEditable(status) : kind === "order" ? orderLinesAreEditable(status) : invoiceLinesAreEditable(status);
    if (!editable) return { ok: false, error: "not_editable" };
    const { data: rows } = await supabase
      .schema("finance")
      .from(table.items)
      .select("id")
      .eq(table.fk, documentId)
      .order("position");
    const current = ((rows ?? []) as { id: string }[]).map((r) => r.id);
    const known = new Set(current);
    // Gewünschte Reihenfolge für bekannte Zeilen; was die Seite noch nicht kannte, bleibt hinten.
    const seen = new Set<string>();
    const ids = [...orderedIds, ...current].filter((id) => known.has(id) && !seen.has(id) && Boolean(seen.add(id)));
    // Erst außer Reichweite schieben, dann setzen: vermeidet Kollisionen bei eindeutigen Positionen.
    for (const [index, id] of ids.entries()) {
      await supabase.schema("finance").from(table.items).update({ position: 100000 + index }).eq("id", id);
    }
    for (const [index, id] of ids.entries()) {
      const { error } = await supabase.schema("finance").from(table.items).update({ position: index + 1 }).eq("id", id);
      if (error) return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "update_failed" };
  }
}
