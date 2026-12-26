import { describe, expect, it } from "vitest";
import { chatRoomLabel } from "../chat-room-label";
import { mapChatMessage, mapChatRoom } from "../map-chat-rpc";
import { CHAT_MESSAGE_MAX_LENGTH, normalizeChatBody } from "../chat-text";

describe("normalizeChatBody", () => {
  it("lehnt nur Whitespace ab", () => {
    expect(normalizeChatBody("  \n")).toEqual({ ok: false, error: "empty" });
  });

  it("trimmt und akzeptiert Text", () => {
    expect(normalizeChatBody("  hallo  ")).toEqual({ ok: true, body: "hallo" });
  });

  it("lehnt 4001 Zeichen ab", () => {
    expect(normalizeChatBody("x".repeat(CHAT_MESSAGE_MAX_LENGTH + 1))).toEqual({
      ok: false,
      error: "too_long",
    });
  });
});

describe("chatRoomLabel", () => {
  it("nimmt bei DM den peerName", () => {
    expect(
      chatRoomLabel(
        { kind: "dm", title: null, peerName: "Jonas Weber" },
        "Chat",
      ),
    ).toBe("Jonas Weber");
  });

  it("nimmt bei fehlendem peerName den anderen Autor", () => {
    expect(
      chatRoomLabel(
        { kind: "dm", title: null, peerName: null },
        "Chat",
        { otherAuthorName: "Jonas Weber" },
      ),
    ).toBe("Jonas Weber");
  });

  it("nimmt bei Gruppen den Titel", () => {
    expect(
      chatRoomLabel({ kind: "group", title: "Team Alpha", peerName: null }, "Chat"),
    ).toBe("Team Alpha");
  });
});

describe("mapChatRoom", () => {
  const base = {
    room_id: "dm-1",
    kind: "dm",
    title: null,
    last_message_at: null,
    last_author_id: null,
    last_read_at: "2026-09-08T00:00:00.000Z",
    unread: false,
  };

  it("liest peer_name", () => {
    expect(mapChatRoom({ ...base, peer_name: "Jonas Weber" }).peerName).toBe("Jonas Weber");
  });

  it("liest camelCase peerName", () => {
    expect(mapChatRoom({ ...base, peerName: "Jonas Weber" }).peerName).toBe("Jonas Weber");
  });

  it("macht leeren peer_name zu null", () => {
    expect(mapChatRoom({ ...base, peer_name: "  " }).peerName).toBeNull();
  });

  it("liest peer_user_id", () => {
    expect(
      mapChatRoom({ ...base, peer_user_id: "user-2" }).peerUserId,
    ).toBe("user-2");
  });
});

describe("mapChatMessage", () => {
  const base = {
    id: "msg-1",
    author_id: "user-1",
    author_name: "Jonas",
    body: "hallo",
    created_at: "2026-09-09T00:00:00.000Z",
    seen: false,
  };

  it("mappt call_event kind", () => {
    expect(mapChatMessage({ ...base, kind: "call_event" }).kind).toBe("call_event");
  });

  it("setzt fehlendes kind auf text", () => {
    expect(mapChatMessage(base).kind).toBe("text");
  });
});
