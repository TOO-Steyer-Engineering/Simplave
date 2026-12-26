import { describe, expect, it } from "vitest";

import {
  MAX_UNPINNED_SESSIONS,
  createEmptySession,
  deleteChatSessionInStore,
  deriveSessionTitle,
  discardEmptyChatSessions,
  emptyStore,
  persistableChatStore,
  sortSessionsForDisplay,
  startNewChatInStore,
  trimUnpinnedSessions,
  visibleChatSessions,
  type ChatSession,
  type ChatStore,
} from "@/lib/ai/ai-chat-storage";

function sessionWithMessage(id: string, title: string, updatedAt = Date.now()): ChatSession {
  return {
    ...createEmptySession(updatedAt),
    id,
    title,
    updatedAt,
    messages: [{ id: `${id}-m`, role: "user", content: title }],
  };
}

describe("ai-chat-storage", () => {
  it("derives title from first user message", () => {
    expect(
      deriveSessionTitle([
        { id: "1", role: "assistant", content: "Hi" },
        { id: "2", role: "user", content: "  Wie viele Rechnungen sind offen?  " },
      ]),
    ).toBe("Wie viele Rechnungen sind offen?");
  });

  it("keeps pinned sessions regardless of count", () => {
    const now = Date.now();
    const pinned = Array.from({ length: 5 }, (_, i) => ({
      ...createEmptySession(now - i),
      pinned: true,
      id: `p${i}`,
    }));
    const unpinned = Array.from({ length: MAX_UNPINNED_SESSIONS + 3 }, (_, i) => ({
      ...createEmptySession(now - 100 - i),
      pinned: false,
      id: `u${i}`,
    }));

    const trimmed = trimUnpinnedSessions([...pinned, ...unpinned]);
    expect(trimmed.filter((s) => s.pinned)).toHaveLength(5);
    expect(trimmed.filter((s) => !s.pinned)).toHaveLength(MAX_UNPINNED_SESSIONS);
    expect(trimmed).toHaveLength(5 + MAX_UNPINNED_SESSIONS);
  });

  it("sorts pinned sessions before unpinned", () => {
    const a = { ...createEmptySession(100), id: "a", pinned: false, title: "u" };
    const b = { ...createEmptySession(200), id: "b", pinned: true, title: "p" };
    expect(sortSessionsForDisplay([a, b]).map((s) => s.id)).toEqual(["b", "a"]);
  });

  it("hides empty drafts from the session list", () => {
    const draft = { ...createEmptySession(1), id: "draft" };
    const real = sessionWithMessage("real", "Hallo", 2);
    expect(visibleChatSessions([draft, real]).map((s) => s.id)).toEqual(["real"]);
  });

  it("discards an unused new chat when Atlas closes", () => {
    const real = sessionWithMessage("real", "Offene Rechnungen", 200);
    const draft = { ...createEmptySession(300), id: "draft" };
    const closed = discardEmptyChatSessions({
      activeSessionId: "draft",
      sessions: [draft, real],
      expanded: false,
    });
    expect(closed.sessions.map((s) => s.id)).toEqual(["real"]);
    expect(closed.activeSessionId).toBe("real");
  });

  it("starts a new chat without leaving extra empty rows", () => {
    const real = sessionWithMessage("real", "Hallo", 1);
    const first = startNewChatInStore({
      activeSessionId: "real",
      sessions: [real],
      expanded: false,
    }, 10);
    expect(visibleChatSessions(first.sessions)).toHaveLength(1);
    expect(first.activeSessionId).not.toBe("real");

    const again = startNewChatInStore(first, 20);
    expect(again.sessions.filter((s) => s.messages.length === 0)).toHaveLength(1);
    expect(again.activeSessionId).toBe(first.activeSessionId);
  });

  it("deletes a chat and lands on a fresh composer without keeping the old row", () => {
    const keep = sessionWithMessage("keep", "Anderer Chat", 1);
    const gone = sessionWithMessage("gone", "Bitte löschen", 2);
    const next = deleteChatSessionInStore(
      { activeSessionId: "gone", sessions: [gone, keep], expanded: false },
      "gone",
      30,
    );
    expect(visibleChatSessions(next.sessions).map((s) => s.id)).toEqual(["keep"]);
    expect(next.sessions.some((s) => s.id === "gone")).toBe(false);
    expect(next.activeSessionId).not.toBe("gone");
    expect(next.activeSessionId).not.toBe("keep");
    expect(next.sessions.find((s) => s.id === next.activeSessionId)?.messages).toEqual([]);
  });

  it("does not persist empty draft sessions", () => {
    const draft = { ...createEmptySession(1), id: "draft" };
    const real = sessionWithMessage("real", "Hallo", 2);
    const store: ChatStore = {
      activeSessionId: "draft",
      sessions: [draft, real],
      expanded: false,
    };
    expect(persistableChatStore(store).sessions.map((s) => s.id)).toEqual(["real"]);
    expect(persistableChatStore(store).activeSessionId).toBe("real");
  });

  it("empty store has no fake Neuer-Chat row", () => {
    const store = emptyStore();
    expect(store.sessions).toEqual([]);
    expect(store.activeSessionId).toBeNull();
  });
});
