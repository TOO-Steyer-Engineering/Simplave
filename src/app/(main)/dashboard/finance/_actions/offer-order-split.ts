"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";

import { resolveInvoiceLegalEntityAssignment } from "@/lib/company/legal-entity-assignment";
import { createClient } from "@/lib/database/server";
import { recomputeOrderTotals } from "@/lib/finance/finance-document-items.server";
import { planOrderFromSelection, type OfferSplitSelection } from "@/lib/finance/offer-order-split";
import { loadOfferSplit, type OfferSplitData } from "@/lib/finance/offer-order-split.server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";

type Result = { ok: true; orderId: string } | { ok: false; error: string };

async function writeContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  try {
    await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  } catch {
    return null;
  }
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  if (!profile?.tenant_id) return null;
  return { supabase, tenantId: profile.tenant_id as string };
}

export async function loadOfferSplitAction(offerId: string): Promise<OfferSplitData | null> {
  const ctx = await writeContext();
  if (!ctx) return null;
  return loadOfferSplit(ctx.supabase, offerId);
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Neue Auftragsbestätigung aus einem Teil des Angebots: gewählte Positionen mit ihrer Menge,
 * Bestellnummer und -datum des Kunden. Kopf (Kunde, Ansprechpartner, Betreff, Projekt, Währung)
 * kommt vom Angebot.
 */
export async function createOrderFromOfferSplit(input: {
  offerId: string;
  customerOrderNumber: string;
  customerOrderDate: string | null;
  selection: OfferSplitSelection;
}): Promise<Result> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "forbidden" };
  const { supabase, tenantId } = ctx;

  const customerOrderNumber = input.customerOrderNumber.trim().slice(0, 80);
  if (!customerOrderNumber) return { ok: false, error: "customer_order_number_required" };
  const customerOrderDate = input.customerOrderDate && DATE.test(input.customerOrderDate) ? input.customerOrderDate : null;

  const { data: offer } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, customer_id, customer_contact_id, currency_code, subject, project_id, tax_profile_id, language_code, site_id")
    .eq("id", input.offerId)
    .maybeSingle();
  if (!offer) return { ok: false, error: "offer_not_found" };

  const split = await loadOfferSplit(supabase, input.offerId);
  const plan = planOrderFromSelection(split.rows, input.selection);
  if (!plan.ok) return { ok: false, error: plan.error === "empty" ? "nothing_selected" : "quantity_too_high" };

  const { data: sourceItems } = await supabase
    .schema("finance")
    .from("offer_items")
    .select("id, description, details, tax_rate_id, tax_category_code")
    .eq("offer_id", input.offerId);
  const extra = new Map(((sourceItems ?? []) as Record<string, unknown>[]).map((r) => [String(r.id), r]));

  const orderNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "order",
    customerId: offer.customer_id as string | null,
    explicitFromUser: "",
    idForFallback: randomUUID(),
    fallbackPrefix: "AUF",
    siteId: (offer.site_id as string | null) ?? null,
  });
  const assignment = await resolveInvoiceLegalEntityAssignment({ tenantId });

  const { data: order, error } = await supabase
    .schema("finance")
    .from("orders")
    .insert({
      tenant_id: tenantId,
      order_number: orderNumber,
      customer_id: offer.customer_id,
      customer_contact_id: offer.customer_contact_id ?? null,
      offer_id: input.offerId,
      subject: offer.subject ?? null,
      project_id: offer.project_id ?? null,
      tax_profile_id: offer.tax_profile_id ?? null,
      language_code: offer.language_code ?? null,
      currency_code: offer.currency_code ?? "EUR",
      legal_entity_id: assignment.legalEntityId,
      customer_order_number: customerOrderNumber,
      customer_order_date: customerOrderDate,
      status: "open",
    })
    .select("id")
    .single();
  if (error || !order) return { ok: false, error: "creation_failed" };

  const orderId = String(order.id);
  const { error: itemsError } = await supabase.schema("finance").from("order_items").insert(
    plan.lines.map((line, index) => {
      const src = extra.get(line.source.id) ?? {};
      const isItem = line.source.lineType === "item";
      return {
        tenant_id: tenantId,
        order_id: orderId,
        offer_item_id: line.source.id,
        position: index + 1,
        line_type: line.source.lineType,
        title: line.source.title,
        description: (src.description as string | null) ?? line.source.title,
        details: (src.details as string | null) ?? null,
        quantity: isItem ? line.quantity : line.source.quantity,
        unit: line.source.unit,
        unit_price_minor: isItem ? line.source.unitPriceMinor : 0,
        total_net_minor: line.netMinor,
        tax_rate_id: isItem ? ((src.tax_rate_id as string | null) ?? null) : null,
        tax_rate_bps: isItem ? line.source.taxRateBps : 0,
        tax_category_code: isItem ? ((src.tax_category_code as string | null) ?? null) : null,
        tax_minor: line.taxMinor,
      };
    }),
  );
  if (itemsError) {
    await supabase.schema("finance").from("orders").delete().eq("id", orderId);
    return { ok: false, error: "creation_failed" };
  }
  await recomputeOrderTotals(orderId);

  revalidatePath("/dashboard/finance/finance-core-orders");
  revalidatePath(`/dashboard/finance/finance-core-offers/${input.offerId}`);
  return { ok: true, orderId };
}

/** Bestellnummer und -datum des Kunden an einer Auftragsbestätigung ändern. */
export async function updateOrderCustomerReference(input: {
  orderId: string;
  customerOrderNumber: string | null;
  customerOrderDate: string | null;
}): Promise<{ ok: boolean }> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false };
  const number = input.customerOrderNumber?.trim().slice(0, 80) || null;
  const date = input.customerOrderDate && DATE.test(input.customerOrderDate) ? input.customerOrderDate : null;
  const { error } = await ctx.supabase
    .schema("finance")
    .from("orders")
    .update({ customer_order_number: number, customer_order_date: date })
    .eq("id", input.orderId);
  if (error) return { ok: false };
  revalidatePath(`/dashboard/finance/finance-core-orders/${input.orderId}`);
  return { ok: true };
}

export type CustomerOrderAnalysis =
  | {
      ok: true;
      order: import("@/lib/finance/customer-order/types").ExtractedCustomerOrder;
      match: import("@/lib/finance/customer-order/match").CustomerOrderMatch;
      model: string;
      /** ai = Positionen von der KI gelesen; text = Artikelcodes im Text gefunden (ohne KI). */
      source: "ai" | "text";
      aiError: string | null;
    }
  | { ok: false; error: "forbidden" | "file_missing" | "file_too_large" | "unsupported_type" | "empty_document" | "ai_unavailable" | "model_output_invalid" | "failed" };

const MAX_PO_BYTES = 15 * 1024 * 1024;

/**
 * Kundenbestellung (PDF/Foto) lesen und den offenen Angebotspositionen zuordnen. Legt nichts an:
 * der Dialog füllt Bestellnummer, Datum und Mengen vor, angelegt wird erst auf Klick.
 */
export async function analyzeCustomerOrderFile(formData: FormData): Promise<CustomerOrderAnalysis> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "forbidden" };
  const offerId = String(formData.get("offerId") ?? "");
  const file = formData.get("file");
  if (!offerId || !(file instanceof File) || file.size === 0) return { ok: false, error: "file_missing" };
  if (file.size > MAX_PO_BYTES) return { ok: false, error: "file_too_large" };

  const { extractCustomerOrder, CustomerOrderExtractionError } = await import("@/lib/finance/customer-order/extract.server");
  const { matchCustomerOrder, matchCustomerOrderByText } = await import("@/lib/finance/customer-order/match");
  const { LocalLlmError } = await import("@/lib/ai/local-llm-client");
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const { order, model, text, aiError } = await extractCustomerOrder(buffer, file.type || "application/pdf");
    const split = await loadOfferSplit(ctx.supabase, offerId);
    const aiMatch = matchCustomerOrder(split.rows, order);
    // Ohne (brauchbare) KI-Zeilen: Artikelcodes der Angebotspositionen im Text suchen.
    if (order.lines.length === 0 || aiMatch.rows.length === 0) {
      const byText = matchCustomerOrderByText(split.rows, text, order);
      if (byText.match.rows.length > 0) {
        return { ok: true, order: byText.order, match: byText.match, model, source: "text", aiError: aiError ?? null };
      }
    }
    return { ok: true, order, match: aiMatch, model, source: order.lines.length > 0 ? "ai" : "text", aiError: aiError ?? null };
  } catch (err) {
    console.error("[customer-order] analyze failed", err);
    if (err instanceof CustomerOrderExtractionError) return { ok: false, error: err.code };
    if (err instanceof LocalLlmError) return { ok: false, error: "ai_unavailable" };
    return { ok: false, error: "failed" };
  }
}
