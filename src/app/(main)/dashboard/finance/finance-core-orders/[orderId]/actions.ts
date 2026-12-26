"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceManage } from "@/lib/permissions/requirePermission";
import { adoptManualNumber, customerSequenceContext } from "@/lib/sequences/manual-number";

const ORDER_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
  open: ["completed", "cancelled"],
  // Versehentlich abgeschlossen oder beim Import falsch gesetzt: wieder öffnen.
  completed: ["open"],
};

export async function setOrderStatus(orderId: string, nextStatus: "open" | "completed" | "cancelled") {
  const supabase = await createClient();
  await requireFinanceManage(supabase);

  const { data: order } = await supabase
    .schema("finance")
    .from("orders")
    .select("id, status")
    .eq("id", orderId)
    .single();
  if (!order) throw new Error("ORDER_NOT_FOUND");

  const allowed = ORDER_STATUS_TRANSITIONS[String(order.status)] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new Error("INVALID_STATUS_TRANSITION");
  }

  const { error } = await supabase
    .schema("finance")
    .from("orders")
    .update({ status: nextStatus })
    .eq("id", orderId);
  if (error) throw new Error(error.message);

  revalidatePath("/dashboard/finance/finance-core-orders");
  revalidatePath(`/dashboard/finance/finance-core-orders/${orderId}`);
}

export type UpdateOrderNumberResult = { ok: true } | { ok: false; error: string };

/**
 * Nummer einer offenen Auftragsbestätigung ändern (Umstieg/Import: eigene, laufende Nummern
 * weiterführen). Je Mandant eindeutig (Index uq_orders_tenant_number).
 */
export async function updateOrderNumber(orderId: string, rawNumber: string): Promise<UpdateOrderNumberResult> {
  const supabase = await createClient();
  await requireFinanceManage(supabase);

  const number = rawNumber.trim().replace(/\s+/g, " ");
  if (!number || number.length > 40) return { ok: false, error: "financeOffers.numberEdit.invalid" };

  const { data: order } = await supabase
    .schema("finance")
    .from("orders")
    .select("id, tenant_id, status, order_number")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { ok: false, error: "financeOffers.numberEdit.failed" };
  if (order.status !== "open") return { ok: false, error: "financeOrders.numberEdit.notOpen" };
  if (order.order_number === number) return { ok: true };

  const { data: taken } = await supabase
    .schema("finance")
    .from("orders")
    .select("id")
    .eq("tenant_id", order.tenant_id)
    .eq("order_number", number)
    .neq("id", orderId)
    .limit(1);
  if (taken?.length) return { ok: false, error: "financeOffers.numberEdit.taken" };

  const { error } = await supabase.schema("finance").from("orders").update({ order_number: number }).eq("id", orderId);
  if (error) {
    return { ok: false, error: error.code === "23505" ? "financeOffers.numberEdit.taken" : "financeOffers.numberEdit.failed" };
  }
  await adoptManualNumber(supabase, "order", number, null, await customerSequenceContext(supabase, "orders", orderId));
  revalidatePath("/dashboard/finance/finance-core-orders");
  revalidatePath(`/dashboard/finance/finance-core-orders/${orderId}`);
  return { ok: true };
}
