import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  summarizeOfferSplit,
  type OfferSplitAllocation,
  type OfferSplitLine,
  type OfferSplitRow,
} from "@/lib/finance/offer-order-split";

export type OfferOrderSummary = {
  id: string;
  orderNumber: string;
  customerOrderNumber: string | null;
  customerOrderDate: string | null;
  orderDate: string | null;
  status: string;
  netMinor: number;
  itemCount: number;
};

export type OfferSplitData = {
  rows: OfferSplitRow[];
  orders: OfferOrderSummary[];
};

type Db = SupabaseClient;

const LINE_TYPES = new Set(["item", "heading", "text", "spacer", "subtotal"]);

/** Positionen des Angebots, was davon in welcher Auftragsbestätigung steckt, und die ABs selbst. */
export async function loadOfferSplit(supabase: Db, offerId: string): Promise<OfferSplitData> {
  const [{ data: itemRows }, { data: orderRows }] = await Promise.all([
    supabase
      .schema("finance")
      .from("offer_items")
      .select("id, position, line_type, title, quantity, unit, unit_price_minor, total_net_minor, tax_rate_bps")
      .eq("offer_id", offerId)
      .order("position"),
    supabase
      .schema("finance")
      .from("orders")
      .select("id, order_number, customer_order_number, customer_order_date, order_date, status, total_net_minor, created_at")
      .eq("offer_id", offerId)
      .order("created_at"),
  ]);

  const lines: OfferSplitLine[] = ((itemRows ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    position: Number(r.position ?? 0),
    lineType: (LINE_TYPES.has(String(r.line_type)) ? r.line_type : "item") as OfferSplitLine["lineType"],
    title: String(r.title ?? ""),
    quantity: Number(r.quantity ?? 0),
    unit: (r.unit as string | null) ?? null,
    unitPriceMinor: Number(r.unit_price_minor ?? 0),
    totalNetMinor: Number(r.total_net_minor ?? 0),
    taxRateBps: Number(r.tax_rate_bps ?? 0),
  }));

  const orders = ((orderRows ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    orderNumber: String(r.order_number ?? ""),
    customerOrderNumber: (r.customer_order_number as string | null) ?? null,
    customerOrderDate: (r.customer_order_date as string | null) ?? null,
    orderDate: (r.order_date as string | null) ?? null,
    status: String(r.status ?? ""),
    netMinor: Number(r.total_net_minor ?? 0),
    itemCount: 0,
  }));

  const activeOrders = orders.filter((o) => o.status !== "cancelled");
  let allocations: OfferSplitAllocation[] = [];
  if (activeOrders.length > 0) {
    const { data: allocRows } = await supabase
      .schema("finance")
      .from("order_items")
      .select("order_id, offer_item_id, quantity, line_type")
      .in(
        "order_id",
        activeOrders.map((o) => o.id),
      );
    const numberById = new Map(activeOrders.map((o) => [o.id, o.orderNumber]));
    for (const row of (allocRows ?? []) as Record<string, unknown>[]) {
      const order = orders.find((o) => o.id === row.order_id);
      if (order && (row.line_type ?? "item") === "item") order.itemCount += 1;
      if (!row.offer_item_id || (row.line_type ?? "item") !== "item") continue;
      allocations.push({
        offerItemId: String(row.offer_item_id),
        orderId: String(row.order_id),
        orderNumber: numberById.get(String(row.order_id)) ?? "",
        quantity: Number(row.quantity ?? 0),
      });
    }
  }
  allocations = allocations.filter((a) => lines.some((l) => l.id === a.offerItemId));
  return { rows: summarizeOfferSplit(lines, allocations), orders };
}
