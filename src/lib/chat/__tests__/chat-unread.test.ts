import { describe, expect, it } from "vitest";
import { isRoomUnread } from "../chat-unread";

describe("isRoomUnread", () => {
  it("eigene letzte Nachricht zählt nicht als ungelesen", () => {
    expect(
      isRoomUnread({
        lastMessageAt: "2026-09-08T12:00:01Z",
        lastReadAt: "2026-09-08T12:00:00Z",
        lastAuthorId: "me",
        viewerId: "me",
      }),
    ).toBe(false);
  });

  it("fremde Nachricht nach last_read_at ist ungelesen", () => {
    expect(
      isRoomUnread({
        lastMessageAt: "2026-09-08T12:00:01Z",
        lastReadAt: "2026-09-08T12:00:00Z",
        lastAuthorId: "you",
        viewerId: "me",
      }),
    ).toBe(true);
  });
});
