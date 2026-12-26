import { afterEach, describe, expect, it, vi, type Mock } from "vitest";

import {
  beaconHangupChatCall,
  beaconLeaveChatCall,
} from "@/lib/chat/chat-call-unload-hangup";

const originalNavigator = globalThis.navigator;
const originalFetch = globalThis.fetch;

type SendBeacon = (url: string, data?: BodyInit | null) => boolean;

function setNavigator(sendBeacon: Mock<SendBeacon>): void {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { sendBeacon },
  });
}

afterEach(() => {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: originalNavigator,
  });
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("beaconLeaveChatCall", () => {
  it("sendet realistischen JSON-Blob an die Leave-Route", async () => {
    const sendBeacon = vi.fn<SendBeacon>(() => true);
    const fetchMock = vi.fn();
    setNavigator(sendBeacon);
    globalThis.fetch = fetchMock;

    expect(beaconLeaveChatCall("call-1")).toBe(true);
    expect(sendBeacon).toHaveBeenCalledOnce();
    const [url, body] = sendBeacon.mock.calls[0];
    expect(url).toBe("/api/chat/calls/leave");
    expect(body).toBeInstanceOf(Blob);
    if (!(body instanceof Blob)) throw new Error("expected beacon Blob");
    expect(body.type).toBe("application/json");
    await expect(body.text()).resolves.toBe('{"callId":"call-1"}');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fällt auf keepalive-fetch zurück und fängt Rejections ab", async () => {
    setNavigator(vi.fn<SendBeacon>(() => false));
    const fetchMock = vi.fn(() => Promise.reject(new Error("offline")));
    globalThis.fetch = fetchMock as typeof fetch;

    expect(beaconLeaveChatCall("call-1")).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith("/api/chat/calls/leave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"callId":"call-1"}',
      keepalive: true,
    });
    await Promise.resolve();
  });

  it("behält den alten Export als Delegate", () => {
    const sendBeacon = vi.fn<SendBeacon>(() => true);
    setNavigator(sendBeacon);

    expect(beaconHangupChatCall("call-1")).toBe(true);
    expect(sendBeacon).toHaveBeenCalledWith(
      "/api/chat/calls/leave",
      expect.any(Blob),
    );
  });
});
