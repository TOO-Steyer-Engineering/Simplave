import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const orderActions = readFileSync(
  new URL("../[orderId]/actions.ts", import.meta.url),
  "utf8",
);
const offerActions = readFileSync(
  new URL("../../finance-core-offers/[offerId]/actions.ts", import.meta.url),
  "utf8",
);
const orderDetail = readFileSync(
  new URL("../[orderId]/OrderDetailClient.tsx", import.meta.url),
  "utf8",
);

describe("order status transitions", () => {
  it("exposes completed and cancelled from open", () => {
    expect(orderActions).toContain('open: ["completed", "cancelled"]');
    expect(orderDetail).toContain("setOrderStatus");
    expect(orderDetail).toContain("financeOrders.markCompleted");
  });
});

describe("offer accepted updates CRM pipeline", () => {
  it("moves linked opportunities and leads to the won stage", () => {
    expect(offerActions).toContain('eq("is_won", true)');
    expect(offerActions).toContain('status: "won"');
    expect(offerActions).toContain("revalidatePath(\"/dashboard/crm/pipeline\")");
  });
});
