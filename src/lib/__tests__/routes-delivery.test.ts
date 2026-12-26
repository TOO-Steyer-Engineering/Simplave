import { describe, expect, it } from "vitest";
import { financeDeliveryNoteNewFromOrderHref } from "@/lib/routes";

describe("financeDeliveryNoteNewFromOrderHref", () => {
  it("baut den Lieferschein-aus-Auftrag-Link", () => {
    expect(financeDeliveryNoteNewFromOrderHref({ orderId: "o-1", customerId: "c-1" })).toBe(
      "/dashboard/finance/finance-core-delivery-notes/new?order_id=o-1&customer_id=c-1",
    );
  });

  it("liefert den Basis-Pfad ohne '?' wenn keine Query-Params gesetzt sind (Zusatz-Test AS1-Review)", () => {
    expect(financeDeliveryNoteNewFromOrderHref({})).toBe(
      "/dashboard/finance/finance-core-delivery-notes/new",
    );
  });
});
