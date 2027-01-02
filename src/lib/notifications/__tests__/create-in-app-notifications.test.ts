import { describe, expect, it, vi } from "vitest";

const sendWebPushToUsers = vi.fn().mockResolvedValue({ sent: 0, failed: 0 });
vi.mock("@/lib/push/web-push.server", () => ({ sendWebPushToUsers }));

import { createInAppNotifications, notificationSourceUuid } from "@/lib/notifications/create-in-app-notifications";

function mockClient(existingIds: string[]) {
  const insert = vi.fn().mockResolvedValue({ error: null });
  const maybeSingle = vi.fn();
  for (const id of existingIds) {
    maybeSingle.mockResolvedValueOnce({ data: { id }, error: null });
  }
  maybeSingle.mockResolvedValue({ data: null, error: null });
  const eq = vi.fn().mockReturnThis();
  const select = vi.fn().mockReturnValue({ eq, maybeSingle });
  eq.mockReturnValue({ eq, maybeSingle, select });
  const from = vi.fn().mockReturnValue({ select, insert, eq, maybeSingle });
  return { from, insert, maybeSingle };
}

describe("createInAppNotifications", () => {
  it("überspringt vorhandene source_type+source_id pro User", async () => {
    const client = mockClient(["existing"]);
    const inserted = await createInAppNotifications(client as never, {
      tenantId: "t1",
      userIds: ["u1", "u2"],
      category: "INFO",
      title: "Zahlung verbucht",
      body: "ok",
      link: "/dashboard/finance/invoices/inv-1",
      sourceType: "FINANCE_PAYMENT_BOOKED",
      sourceId: "pay-1",
    });
    expect(inserted).toBe(1);
    expect(client.insert).toHaveBeenCalledTimes(1);
    expect(client.insert).toHaveBeenCalledWith({
      tenant_id: "t1",
      user_id: "u2",
      category: "INFO",
      title: "Zahlung verbucht",
      body: "ok",
      link: "/dashboard/finance/invoices/inv-1",
      source_type: "FINANCE_PAYMENT_BOOKED",
      // source_id ist eine UUID-Spalte: Schlüssel ohne UUID-Form werden stabil abgebildet.
      source_id: await notificationSourceUuid("pay-1"),
    });
    // Push nur an den Benutzer, der die Meldung wirklich neu bekommen hat.
    expect(sendWebPushToUsers).toHaveBeenLastCalledWith(["u2"], {
      title: "Zahlung verbucht",
      body: "ok",
      url: "/dashboard/finance/invoices/inv-1",
      tag: "FINANCE_PAYMENT_BOOKED:pay-1",
    });
  });

  it("legt ohne source_id für jeden Empfänger an", async () => {
    const client = mockClient([]);
    const inserted = await createInAppNotifications(client as never, {
      tenantId: "t1",
      userIds: ["u1", "u2"],
      category: "INFO",
      title: "Atlas",
      body: null,
      link: null,
      sourceType: "ATLAS_RESEARCH",
    });
    expect(inserted).toBe(2);
    expect(client.insert).toHaveBeenCalledTimes(2);
    expect(sendWebPushToUsers).toHaveBeenLastCalledWith(["u1", "u2"], expect.objectContaining({ url: "/heute", tag: "ATLAS_RESEARCH" }));
  });
});
