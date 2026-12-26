/** @vitest-environment jsdom */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ChatCallSession } from "@/components/chat/ChatCallProvider";
import type { ChatCall } from "@/lib/chat/chat-call-types";
import {
  InternalChatBridgeProvider,
  useInternalChatBridge,
} from "@/lib/chat/internal-chat-bridge-context";

const actionMocks = vi.hoisted(() => ({
  unread: vi.fn().mockResolvedValue({ ok: true, count: 0 }),
  incoming: vi.fn().mockResolvedValue({ ok: true, calls: [] }),
}));

vi.mock("@/lib/chat/chat-poll-client", () => ({
  fetchChatUnreadCount: actionMocks.unread,
  fetchIncomingChatCalls: actionMocks.incoming,
}));

vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
  ok: true,
  json: async () => ({ configured: true, signalingReachable: true }),
}));

function sampleCall(
  callId = "call-1",
  overrides: Partial<ChatCall> = {},
): ChatCall {
  return {
    callId,
    roomId: "room-1",
    livekitRoom: `easyerp-call-${callId}`,
    status: "active",
    startedAt: null,
    endedAt: null,
    endedReason: null,
    createdAt: "2026-09-21T00:00:00.000Z",
    callerId: "user-1",
    calleeId: "user-2",
    callerName: "Ada",
    calleeName: "Bert",
    ...overrides,
  };
}

function SessionProbe() {
  const bridge = useInternalChatBridge();
  const canonical: ChatCallSession | null = bridge.callSession;
  return (
    <>
      <output data-testid="session">
        {canonical
          ? `${canonical.call.callId}:${canonical.call.status}:${canonical.url}`
          : "none"}
      </output>
      <output data-testid="legacy">
        {bridge.activeCall?.callId ?? "none"}:{bridge.livekitSession?.url ?? "none"}
      </output>
      <output data-testid="incoming">
        {bridge.incomingCalls.map((call) => call.callId).join(",") || "none"}
      </output>
      <button
        type="button"
        onClick={() => bridge.setCallSession({
          call: sampleCall(),
          url: "wss://canonical.test",
          token: "canonical-token",
          devices: { microphoneDeviceId: "mic-1", cameraDeviceId: null },
        })}
      >
        canonical
      </button>
      <button
        type="button"
        onClick={() => {
          bridge.setActiveCall(sampleCall());
          bridge.setLivekitSession({ url: "wss://legacy.test", token: "legacy-token" });
        }}
      >
        legacy
      </button>
      <button type="button" onClick={bridge.refreshIncoming}>
        refresh-incoming
      </button>
      <button
        type="button"
        onClick={() => bridge.setActiveCall(sampleCall("call-2"))}
      >
        new-call-draft
      </button>
      <button
        type="button"
        onClick={() => bridge.setLivekitSession({
          url: "wss://new-call.test",
          token: "new-call-token",
        })}
      >
        new-call-credentials
      </button>
      <button
        type="button"
        onClick={() => bridge.setActiveCall(sampleCall("call-1", {
          status: "ended",
          endedAt: "2026-09-21T00:10:00.000Z",
        }))}
      >
        same-call-update
      </button>
    </>
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("InternalChatBridgeProvider call session", () => {
  beforeEach(() => {
    vi.useRealTimers();
    actionMocks.unread.mockReset().mockResolvedValue({ ok: true, count: 0 });
    actionMocks.incoming.mockReset().mockResolvedValue({ ok: true, calls: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("verwendet callSession als kanonische Quelle und leitet Legacy-Felder ab", async () => {
    render(
      <InternalChatBridgeProvider enabled>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "canonical" }));
    await waitFor(() => {
      expect(screen.getByTestId("session").textContent).toBe(
        "call-1:active:wss://canonical.test",
      );
      expect(screen.getByTestId("legacy").textContent).toBe("call-1:wss://canonical.test");
    });
  });

  it("komponiert die deprecated Setter ohne zweiten konkurrierenden State", async () => {
    render(
      <InternalChatBridgeProvider enabled>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "legacy" }));
    await waitFor(() => {
      expect(screen.getByTestId("session").textContent).toBe(
        "call-1:active:wss://legacy.test",
      );
      expect(screen.getByTestId("legacy").textContent).toBe("call-1:wss://legacy.test");
    });
  });

  it("pausiert den Incoming-Poll während einer aktiven Call-Session", async () => {
    vi.useFakeTimers();
    actionMocks.incoming.mockClear();

    render(
      <InternalChatBridgeProvider enabled>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(actionMocks.incoming).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "canonical" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });

    expect(actionMocks.incoming).toHaveBeenCalledTimes(1);
  });

  it("verhindert überlappende Initial-, Intervall- und manuelle Incoming-Polls", async () => {
    vi.useFakeTimers();
    const pending = deferred<{ ok: true; calls: ChatCall[] }>();
    actionMocks.incoming.mockReturnValue(pending.promise);

    render(
      <InternalChatBridgeProvider enabled>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByRole("button", { name: "refresh-incoming" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });

    expect(actionMocks.incoming).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve({ ok: true, calls: [sampleCall("incoming-1")] });
      await pending.promise;
    });
    expect(screen.getByTestId("incoming").textContent).toBe("incoming-1");
  });

  it("verwirft eine alte Incoming-Antwort nach Session-Wechsel", async () => {
    const pending = deferred<{ ok: true; calls: ChatCall[] }>();
    actionMocks.incoming.mockReturnValue(pending.promise);

    render(
      <InternalChatBridgeProvider enabled>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(screen.getByRole("button", { name: "canonical" }));

    await act(async () => {
      pending.resolve({ ok: true, calls: [sampleCall("stale-incoming")] });
      await pending.promise;
    });

    expect(screen.getByTestId("incoming").textContent).toBe("none");
  });

  it("verwirft eine alte Incoming-Antwort nach Disable", async () => {
    const pending = deferred<{ ok: true; calls: ChatCall[] }>();
    actionMocks.incoming.mockReturnValue(pending.promise);

    const view = render(
      <InternalChatBridgeProvider enabled>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    view.rerender(
      <InternalChatBridgeProvider enabled={false}>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );

    await act(async () => {
      pending.resolve({ ok: true, calls: [sampleCall("stale-disabled")] });
      await pending.promise;
    });

    expect(screen.getByTestId("incoming").textContent).toBe("none");
  });

  it("behält die bestehende Incoming-Liste bei Action-Rejection", async () => {
    actionMocks.incoming
      .mockResolvedValueOnce({ ok: true, calls: [sampleCall("incoming-1")] })
      .mockRejectedValueOnce(new Error("network"));

    render(
      <InternalChatBridgeProvider enabled>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId("incoming").textContent).toBe("incoming-1");
    });

    fireEvent.click(screen.getByRole("button", { name: "refresh-incoming" }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId("incoming").textContent).toBe("incoming-1");
  });

  it("hängt alte Credentials nie an einen neuen Legacy-Call", async () => {
    render(
      <InternalChatBridgeProvider enabled>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "canonical" }));
    await waitFor(() => {
      expect(screen.getByTestId("session").textContent).toContain(
        "call-1:active:wss://canonical.test",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "new-call-draft" }));
    expect(screen.getByTestId("session").textContent).toBe("none");

    fireEvent.click(screen.getByRole("button", { name: "new-call-credentials" }));
    await waitFor(() => {
      expect(screen.getByTestId("session").textContent).toBe(
        "call-2:active:wss://new-call.test",
      );
    });
  });

  it("bewahrt Credentials bei Legacy-Updates desselben Calls", async () => {
    render(
      <InternalChatBridgeProvider enabled>
        <SessionProbe />
      </InternalChatBridgeProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "canonical" }));
    fireEvent.click(screen.getByRole("button", { name: "same-call-update" }));

    await waitFor(() => {
      expect(screen.getByTestId("session").textContent).toBe(
        "call-1:ended:wss://canonical.test",
      );
    });
  });
});
