/** @vitest-environment jsdom */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  InternalChatBridgeProvider,
  UNREACHABLE_CALLS_HEALTH,
  useInternalChatBridge,
} from "@/lib/chat/internal-chat-bridge-context";

vi.mock("@/lib/chat/chat-poll-client", () => ({
  fetchChatUnreadCount: vi.fn().mockResolvedValue({ ok: true, count: 0 }),
  fetchIncomingChatCalls: vi.fn().mockResolvedValue({ ok: true, calls: [] }),
}));

function HealthProbe({ onHealth }: { onHealth?: (health: unknown) => void }) {
  const { callsHealth, refreshCallsHealth } = useInternalChatBridge();
  React.useEffect(() => {
    onHealth?.(callsHealth);
  }, [callsHealth, onHealth]);
  return (
    <button type="button" data-testid="refresh-health" onClick={refreshCallsHealth}>
      refresh
    </button>
  );
}

describe("InternalChatBridgeProvider calls health polling", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("setzt nach stale healthy bei Route-Fehler auf unreachable fail-closed", async () => {
    let latestHealth: unknown = "unset";
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ configured: true, signalingReachable: true }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
      });

    render(
      <InternalChatBridgeProvider enabled>
        <HealthProbe onHealth={(health) => { latestHealth = health; }} />
      </InternalChatBridgeProvider>,
    );

    await waitFor(() => {
      expect(latestHealth).toEqual({ configured: true, signalingReachable: true });
    });

    fireEvent.click(screen.getByTestId("refresh-health"));

    await waitFor(() => {
      expect(latestHealth).toEqual(UNREACHABLE_CALLS_HEALTH);
    });
  });

  it("modelliert Transport-Fehler als configured true und unreachable", async () => {
    let latestHealth: unknown = "unset";
    fetchMock.mockRejectedValue(new Error("network down"));

    render(
      <InternalChatBridgeProvider enabled>
        <HealthProbe onHealth={(health) => { latestHealth = health; }} />
      </InternalChatBridgeProvider>,
    );

    await waitFor(() => {
      expect(latestHealth).toEqual(UNREACHABLE_CALLS_HEALTH);
    });
  });

  it("übernimmt configured false nur aus erfolgreichem Route-Body", async () => {
    let latestHealth: unknown = "unset";
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ configured: false, signalingReachable: false }),
    });

    render(
      <InternalChatBridgeProvider enabled>
        <HealthProbe onHealth={(health) => { latestHealth = health; }} />
      </InternalChatBridgeProvider>,
    );

    await waitFor(() => {
      expect(latestHealth).toEqual({ configured: false, signalingReachable: false });
    });
  });

  it("schreibt unreachable fail-closed bei non-ok Response", async () => {
    let latestHealth: unknown = "unset";
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
    });

    render(
      <InternalChatBridgeProvider enabled>
        <HealthProbe onHealth={(health) => { latestHealth = health; }} />
      </InternalChatBridgeProvider>,
    );

    await waitFor(() => {
      expect(latestHealth).toEqual(UNREACHABLE_CALLS_HEALTH);
    });
  });

  it("verhindert State-Updates nach disable bei in-flight Fetch", async () => {
    let resolveFetch: ((value: Response) => void) | null = null;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    let latestHealth: unknown = "unset";
    const { rerender } = render(
      <InternalChatBridgeProvider enabled>
        <HealthProbe onHealth={(health) => { latestHealth = health; }} />
      </InternalChatBridgeProvider>,
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    rerender(
      <InternalChatBridgeProvider enabled={false}>
        <HealthProbe onHealth={(health) => { latestHealth = health; }} />
      </InternalChatBridgeProvider>,
    );

    await act(async () => {
      resolveFetch?.({
        ok: true,
        json: async () => ({ configured: true, signalingReachable: true }),
      } as Response);
    });

    expect(latestHealth).toBeNull();
  });

  it("verhindert State-Updates nach disable während JSON-Parsing", async () => {
    let resolveJson: ((value: unknown) => void) | null = null;
    fetchMock.mockResolvedValue({
      ok: true,
      json: () =>
        new Promise((resolve) => {
          resolveJson = resolve;
        }),
    });

    let latestHealth: unknown = "unset";
    const { rerender } = render(
      <InternalChatBridgeProvider enabled>
        <HealthProbe onHealth={(health) => { latestHealth = health; }} />
      </InternalChatBridgeProvider>,
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    rerender(
      <InternalChatBridgeProvider enabled={false}>
        <HealthProbe onHealth={(health) => { latestHealth = health; }} />
      </InternalChatBridgeProvider>,
    );

    await act(async () => {
      resolveJson?.({ configured: true, signalingReachable: true });
      await Promise.resolve();
    });

    expect(latestHealth).toBeNull();
  });

  it("räumt focus listener und interval beim Unmount auf", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ configured: true, signalingReachable: true }),
    });

    const addListener = vi.spyOn(window, "addEventListener");
    const removeListener = vi.spyOn(window, "removeEventListener");
    const setIntervalSpy = vi.spyOn(window, "setInterval");
    const clearIntervalSpy = vi.spyOn(window, "clearInterval");

    const { unmount } = render(
      <InternalChatBridgeProvider enabled>
        <HealthProbe />
      </InternalChatBridgeProvider>,
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    const focusAdds = addListener.mock.calls.filter(([event]) => event === "focus").length;
    expect(focusAdds).toBeGreaterThan(0);
    expect(setIntervalSpy).toHaveBeenCalled();

    unmount();

    const focusRemoves = removeListener.mock.calls.filter(([event]) => event === "focus").length;
    expect(focusRemoves).toBeGreaterThanOrEqual(focusAdds);
    expect(clearIntervalSpy).toHaveBeenCalled();
  });
});
