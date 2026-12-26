import { describe, expect, it } from "vitest";
import { mapChatMessage } from "@/lib/chat/map-chat-rpc";
import { CHAT_REACTION_EMOJIS } from "@/lib/chat/chat-reactions";

describe("mapChatMessage reactions", () => {
  it("mappt leere reactions auf []", () => {
    const message = mapChatMessage({
      id: "m1",
      author_id: "u1",
      author_name: "A",
      body: "hi",
      created_at: "2026-09-10T10:00:00Z",
      seen: true,
      kind: "text",
    });
    expect(message.reactions).toEqual([]);
  });

  it("mappt Aggregates inkl. mine", () => {
    const message = mapChatMessage({
      id: "m1",
      author_id: "u1",
      author_name: "A",
      body: "hi",
      created_at: "2026-09-10T10:00:00Z",
      seen: false,
      kind: "text",
      reactions: [
        { emoji: "👍", count: 2, mine: true },
        { emoji: "🔥", count: 1, mine: false },
      ],
    });
    expect(message.reactions).toEqual([
      { emoji: "👍", count: 2, mine: true },
      { emoji: "🔥", count: 1, mine: false },
    ]);
  });

  it("definiert das feste Emoji-Set", () => {
    expect(CHAT_REACTION_EMOJIS).toEqual([
      "👍",
      "❤️",
      "😂",
      "😮",
      "😢",
      "🙏",
      "🎉",
      "🔥",
      "👀",
    ]);
  });
});
