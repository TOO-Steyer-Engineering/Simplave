import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const from = vi.fn();
  return {
    from,
    createServiceRoleClient: vi.fn(async () => ({ from })),
  };
});

vi.mock("@/lib/database/server", () => ({
  createServiceRoleClient: mocks.createServiceRoleClient,
}));

import { notifyChatMessage } from "@/lib/notifications/notify-chat-message";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";

function mockSelectChain(data: { id?: string } | null) {
  const maybeSingle = vi.fn(async () => ({ data, error: null }));
  const eq4 = vi.fn(() => ({ maybeSingle }));
  const eq3 = vi.fn(() => ({ eq: eq4 }));
  const eq2 = vi.fn(() => ({ eq: eq3 }));
  const eq1 = vi.fn(() => ({ eq: eq2 }));
  const select = vi.fn(() => ({ eq: eq1 }));
  return { select, maybeSingle, eq1, eq2, eq3, eq4 };
}

describe("notifyChatMessage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("überspringt Empfänger mit ungelesener CHAT_MESSAGE für denselben Raum", async () => {
    const unread = mockSelectChain({ id: "existing-unread" });
    const insert = vi.fn(async () => ({ error: null }));
    mocks.from.mockReturnValue({ select: unread.select, insert });

    const inserted = await notifyChatMessage({
      tenantId: "tenant-1",
      recipientIds: ["user-2"],
      roomId: "room-1",
      preview: "Hallo",
    });

    expect(inserted).toBe(0);
    expect(unread.eq1).toHaveBeenCalledWith("user_id", "user-2");
    expect(unread.eq2).toHaveBeenCalledWith("source_type", NOTIFICATION_SOURCE.CHAT_MESSAGE);
    expect(unread.eq3).toHaveBeenCalledWith("source_id", "room-1");
    expect(unread.eq4).toHaveBeenCalledWith("is_read", false);
    expect(insert).not.toHaveBeenCalled();
  });

  it("legt Benachrichtigung an wenn nur eine gelesene Zeile existiert", async () => {
    const unread = mockSelectChain(null);
    const insert = vi.fn(async () => ({ error: null }));
    mocks.from.mockImplementation((table: string) => {
      if (table === "hr_core_notifications") {
        return { select: unread.select, insert };
      }
      return { select: unread.select };
    });

    const inserted = await notifyChatMessage({
      tenantId: "home-tenant-1",
      recipientIds: ["user-2"],
      roomId: "room-1",
      preview: "Neue Nachricht",
    });

    expect(inserted).toBe(1);
    expect(insert).toHaveBeenCalledWith({
      tenant_id: "home-tenant-1",
      user_id: "user-2",
      category: "INFO",
      title: "Neue Nachricht",
      body: null,
      link: null,
      source_type: NOTIFICATION_SOURCE.CHAT_MESSAGE,
      source_id: "room-1",
    });
  });
});
