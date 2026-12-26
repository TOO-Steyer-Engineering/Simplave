"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";
import {
  PURCHASE_ORDER_STATUSES,
  type PurchaseOrderItemInput,
  type PurchaseOrderStatus,
} from "@/lib/finance/purchase-orders";

type Fail = { ok: false; error: string };


const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function writeContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) return null;
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  if (!profile?.tenant_id) return null;
  return { supabase, userId: user.id, tenantId: String(profile.tenant_id) };
}

function revalidate(id?: string, vendorId?: string | null) {
  revalidatePath(Routes.finance.purchaseOrders);
  if (id) revalidatePath(Routes.finance.purchaseOrder(id));
  if (vendorId) revalidatePath(Routes.finance.vendor(vendorId));
}

/** Neue Bestellung (Entwurf) für einen Lieferanten, optional mit Projekt. Nummer aus dem Kreis „BE-“. */
export async function createPurchaseOrder(input: {
  vendorId: string;
  projectId?: string | null;
}): Promise<{ ok: true; id: string } | Fail> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "purchaseOrders.errors.forbidden" };
  if (!UUID.test(input.vendorId)) return { ok: false, error: "purchaseOrders.errors.vendorRequired" };
  const { data: vendor } = await ctx.supabase
    .schema("finance")
    .from("vendors")
    .select("id, default_currency_code")
    .eq("id", input.vendorId)
    .maybeSingle();
  if (!vendor) return { ok: false, error: "purchaseOrders.errors.vendorRequired" };

  const number = await resolveFinanceDocumentNumber(ctx.supabase, {
    sequenceType: "purchase_order",
    explicitFromUser: "",
    idForFallback: randomUUID(),
    fallbackPrefix: "BE",
    siteId: null,
  });
  const { data, error } = await ctx.supabase
    .schema("finance")
    .from("purchase_orders")
    .insert({
      tenant_id: ctx.tenantId,
      po_number: number,
      vendor_id: input.vendorId,
      project_id: input.projectId && UUID.test(input.projectId) ? input.projectId : null,
      currency_code: (vendor.default_currency_code as string | null) || "EUR",
      created_by: ctx.userId,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[purchase-orders] anlegen:", error?.message);
    return { ok: false, error: "purchaseOrders.errors.createFailed" };
  }
  revalidate(String(data.id), input.vendorId);
  return { ok: true, id: String(data.id) };
}

/** Kopfdaten speichern (Betreff, Projekt, Daten, Texte). */
export async function updatePurchaseOrderHeader(input: {
  id: string;
  subject: string | null;
  projectId: string | null;
  orderDate: string;
  deliveryDate: string | null;
  introText: string | null;
  closingText: string | null;
  notesInternal: string | null;
}): Promise<{ ok: true } | Fail> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "purchaseOrders.errors.forbidden" };
  if (!DATE.test(input.orderDate) || (input.deliveryDate && !DATE.test(input.deliveryDate))) {
    return { ok: false, error: "purchaseOrders.errors.invalidDate" };
  }
  const { data, error } = await ctx.supabase
    .schema("finance")
    .from("purchase_orders")
    .update({
      subject: input.subject?.trim() || null,
      project_id: input.projectId && UUID.test(input.projectId) ? input.projectId : null,
      order_date: input.orderDate,
      delivery_date: input.deliveryDate || null,
      intro_text: input.introText?.trim() || null,
      closing_text: input.closingText?.trim() || null,
      notes_internal: input.notesInternal?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id)
    .select("vendor_id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "purchaseOrders.errors.saveFailed" };
  revalidate(input.id, data.vendor_id as string);
  return { ok: true };
}

/** Positionen ersetzen und Summen neu berechnen. */
export async function savePurchaseOrderItems(
  id: string,
  items: PurchaseOrderItemInput[],
): Promise<{ ok: true } | Fail> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "purchaseOrders.errors.forbidden" };
  if (items.length > 300) return { ok: false, error: "purchaseOrders.errors.saveFailed" };
  const finance = ctx.supabase.schema("finance");
  const { data: po } = await finance.from("purchase_orders").select("id, vendor_id").eq("id", id).maybeSingle();
  if (!po) return { ok: false, error: "purchaseOrders.errors.saveFailed" };

  const rows = items
    .filter((item) => item.title.trim() || item.description?.trim())
    .map((item, index) => {
      const quantity = Number.isFinite(item.quantity) ? item.quantity : 0;
      const unitPriceMinor = Math.round(Number.isFinite(item.unitPriceMinor) ? item.unitPriceMinor : 0);
      return {
        tenant_id: ctx.tenantId,
        purchase_order_id: id,
        position: index + 1,
        title: item.title.trim(),
        description: item.description?.trim() || null,
        quantity,
        unit: item.unit?.trim() || null,
        unit_price_minor: unitPriceMinor,
        tax_rate_bps: Math.max(0, Math.min(10000, Math.round(item.taxRateBps))),
        total_net_minor: Math.round(quantity * unitPriceMinor),
      };
    });

  const { error: delError } = await finance.from("purchase_order_items").delete().eq("purchase_order_id", id);
  if (delError) return { ok: false, error: "purchaseOrders.errors.saveFailed" };
  if (rows.length > 0) {
    const { error } = await finance.from("purchase_order_items").insert(rows);
    if (error) {
      console.error("[purchase-orders] Positionen:", error.message);
      return { ok: false, error: "purchaseOrders.errors.saveFailed" };
    }
  }
  await finance.rpc("recompute_purchase_order_totals", { p_id: id });
  revalidate(id, po.vendor_id as string);
  return { ok: true };
}

/** Status setzen: bestätigt, erhalten, storniert, wieder offen (versendet). */
export async function setPurchaseOrderStatus(id: string, status: PurchaseOrderStatus): Promise<{ ok: true } | Fail> {
  const ctx = await writeContext();
  if (!ctx) return { ok: false, error: "purchaseOrders.errors.forbidden" };
  if (!(PURCHASE_ORDER_STATUSES as readonly string[]).includes(status) || status === "draft") {
    return { ok: false, error: "purchaseOrders.errors.saveFailed" };
  }
  const { data, error } = await ctx.supabase
    .schema("finance")
    .from("purchase_orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("vendor_id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "purchaseOrders.errors.saveFailed" };
  revalidate(id, data.vendor_id as string);
  return { ok: true };
}

/** Entwurf löschen (nur Entwürfe, nur finance.manage). */
export async function deletePurchaseOrderDraft(id: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  if (!(await hasPermission(supabase, "finance.manage"))) return { ok: false, error: "purchaseOrders.errors.forbidden" };
  const { data: deleted, error } = await supabase
    .schema("finance")
    .from("purchase_orders")
    .delete()
    .eq("id", id)
    .eq("status", "draft")
    .select("id, vendor_id");
  if (error || !deleted?.length) return { ok: false, error: "purchaseOrders.errors.deleteNotDraft" };
  // Kein revalidatePath: das würde die gerade gelöschte Seite neu rendern (404). Der Client
  // wechselt per router.replace auf die vorherige Seite, die frisch geladen wird.
  return { ok: true };
}
