/** @vitest-environment node */

import { describe, expect, it, vi } from "vitest";

import { finishChatCallAfterLivekitFailure } from "../chat-call-livekit-failure-cleanup";

describe("finishChatCallAfterLivekitFailure", () => {
  it("begrenzt den idempotenten Server-Abschluss auf zwei Versuche", async () => {
    const finishServerCall = vi.fn().mockRejectedValue(new Error("server unavailable"));
    const disconnect = vi.fn();
    const clearActiveCall = vi.fn();
    const clearLivekitSession = vi.fn();
    const refreshIncoming = vi.fn();

    await expect(
      finishChatCallAfterLivekitFailure({
        finishServerCall,
        disconnect,
        clearActiveCall,
        clearLivekitSession,
        refreshIncoming,
      }),
    ).resolves.toBeUndefined();

    expect(finishServerCall).toHaveBeenCalledTimes(2);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(clearActiveCall).toHaveBeenCalledTimes(1);
    expect(clearLivekitSession).toHaveBeenCalledTimes(1);
    expect(refreshIncoming).toHaveBeenCalledTimes(1);
  });

  it("führt jeden lokalen Cleanup-Schritt im finally auch nach Rejections aus", async () => {
    const calls: string[] = [];

    await expect(
      finishChatCallAfterLivekitFailure({
        finishServerCall: vi.fn().mockResolvedValue({ ok: true }),
        disconnect: () => {
          calls.push("disconnect");
          throw new Error("disconnect failed");
        },
        clearActiveCall: () => {
          calls.push("active");
        },
        clearLivekitSession: async () => {
          calls.push("session");
          throw new Error("session failed");
        },
        refreshIncoming: () => {
          calls.push("refresh");
        },
      }),
    ).resolves.toBeUndefined();

    expect(calls).toEqual(["disconnect", "active", "session", "refresh"]);
  });

  it("wiederholt einen erfolgreichen Server-Abschluss nicht", async () => {
    const finishServerCall = vi.fn().mockResolvedValue({ ok: true });

    await finishChatCallAfterLivekitFailure({
      finishServerCall,
      disconnect: vi.fn(),
      clearActiveCall: vi.fn(),
      clearLivekitSession: vi.fn(),
      refreshIncoming: vi.fn(),
    });

    expect(finishServerCall).toHaveBeenCalledTimes(1);
  });

  it("behandelt ok:false als Fehlversuch und retryt höchstens einmal", async () => {
    const finishServerCall = vi
      .fn()
      .mockResolvedValue({ ok: false, error: "database_unavailable" });
    const disconnect = vi.fn();

    await expect(
      finishChatCallAfterLivekitFailure({
        finishServerCall,
        disconnect,
        clearActiveCall: vi.fn(),
        clearLivekitSession: vi.fn(),
        refreshIncoming: vi.fn(),
      }),
    ).resolves.toBeUndefined();

    expect(finishServerCall).toHaveBeenCalledTimes(2);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it.each(["not_active", "call_not_found"])(
    "behandelt %s als idempotent abgeschlossen",
    async (error) => {
      const finishServerCall = vi
        .fn()
        .mockResolvedValue({ ok: false, error });

      await finishChatCallAfterLivekitFailure({
        finishServerCall,
        disconnect: vi.fn(),
        clearActiveCall: vi.fn(),
        clearLivekitSession: vi.fn(),
        refreshIncoming: vi.fn(),
      });

      expect(finishServerCall).toHaveBeenCalledTimes(1);
    },
  );

  it("retryt nach Promise-Rejection und fängt auch die zweite Rejection ab", async () => {
    const finishServerCall = vi
      .fn()
      .mockRejectedValueOnce(new Error("network"))
      .mockRejectedValueOnce(new Error("network"));

    await expect(
      finishChatCallAfterLivekitFailure({
        finishServerCall,
        disconnect: vi.fn(),
        clearActiveCall: vi.fn(),
        clearLivekitSession: vi.fn(),
        refreshIncoming: vi.fn(),
      }),
    ).resolves.toBeUndefined();

    expect(finishServerCall).toHaveBeenCalledTimes(2);
  });
});
