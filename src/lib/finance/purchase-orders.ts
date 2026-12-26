/** Einkauf: Bestellungen an Lieferanten (finance.purchase_orders). */

export const PURCHASE_ORDER_STATUSES = ["draft", "sent", "confirmed", "received", "cancelled"] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export type PurchaseOrderItemInput = {
  title: string;
  description: string | null;
  quantity: number;
  unit: string | null;
  unitPriceMinor: number;
  taxRateBps: number;
};

/** Statusfarbe wie bei den Kundenbelegen. */
export function purchaseOrderBadgeStatus(status: string): string {
  if (status === "confirmed") return "accepted";
  if (status === "received") return "paid";
  return status;
}
