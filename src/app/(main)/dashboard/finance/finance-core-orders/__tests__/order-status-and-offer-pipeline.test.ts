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
// Statuswechsel sitzt in der Kopfleiste der Belegseite.
const orderHeaderActions = readFileSync(
  new URL("../../../../../../components/finance/document-page/OrderHeaderActions.tsx", import.meta.url),
  "utf8",
);

describe("order status transitions", () => {
  it("exposes completed and cancelled from open", () => {
    expect(orderActions).toContain('open: ["completed", "cancelled"]');
    expect(orderHeaderActions).toContain("setOrderStatus");
    expect(orderHeaderActions).toContain("financeOrders.listStatus.complete");
  });
});

describe("offer accepted updates CRM pipeline", () => {
  it("moves linked opportunities and leads to the won stage", () => {
    expect(offerActions).toContain('eq("is_won", true)');
    expect(offerActions).toContain('status: "won"');
    // Pipeline lebt im Vertrieb-Hub; der alte Pfad leitet dorthin um.
    expect(offerActions).toContain("revalidatePath(Routes.crm.pipeline)");
    expect(offerActions).toContain("revalidatePath(Routes.finance.sales)");
  });
});
