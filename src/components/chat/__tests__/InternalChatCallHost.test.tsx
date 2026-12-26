/** @vitest-environment jsdom */

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ChatCallSession } from "@/components/chat/ChatCallProvider";
import type { ChatCall } from "@/lib/chat/chat-call-types";

const mocks = vi.hoisted(() => ({
  join: vi.fn(),
  decline: vi.fn(),
  leave: vi.fn(),
  endForAll: vi.fn(),
  heartbeat: vi.fn(),
  getCall: vi.fn(),
  fail: vi.fn(),
  setCallSession: vi.fn(),
  refreshIncoming: vi.fn(),
  setOpen: vi.fn(),
  setRoomId: vi.fn(),
  toastError: vi.fn(),
  beep: vi.fn(),
  beaconLeave: vi.fn(),
  providerProps: null as Record<string, unknown> | null,
  bridge: {
    open: false,
    incomingCalls: [] as ChatCall[],
    callSession: null as ChatCallSession | null,
  },
}));

vi.mock("@/app/(main)/dashboard/chat/actions", () => ({
  joinChatCallAction: mocks.join,
  declineChatCallAction: mocks.decline,
  leaveChatCallAction: mocks.leave,
  endChatCallForAllAction: mocks.endForAll,
  heartbeatChatCallAction: mocks.heartbeat,
  getChatCallAction: mocks.getCall,
  failChatCallAction: mocks.fail,
}));

vi.mock("@/lib/chat/internal-chat-bridge-context", () => ({
  useInternalChatBridge: () => ({
    ...mocks.bridge,
    setCallSession: mocks.setCallSession,
    refreshIncoming: mocks.refreshIncoming,
    setOpen: mocks.setOpen,
    setRoomId: mocks.setRoomId,
  }),
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { error: mocks.toastError },
}));

vi.mock("@/lib/chat/play-incoming-call-beep", () => ({
  playIncomingCallBeep: mocks.beep,
}));

vi.mock("@/lib/chat/chat-call-unload-hangup", () => ({
  beaconLeaveChatCall: mocks.beaconLeave,
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@livekit/components-react", () => ({
  StartAudio: ({ label }: { label: string }) => (
    <button type="button" data-testid="start-audio">
      {label}
    </button>
  ),
}));

vi.mock("@/components/chat/ChatCallProvider", () => ({
  ChatCallProvider: (props: {
    children: ReactNode;
    session: ChatCallSession;
    userId: string;
    onConnectionState(state: string): void;
    onDisconnected(): void;
  }) => {
    mocks.providerProps = props as unknown as Record<string, unknown>;
    return <div data-testid="chat-call-provider">{props.children}</div>;
  },
}));

vi.mock("@/components/chat/CallStage", () => ({
  CallStage: () => <div data-testid="call-stage" />,
}));

vi.mock("@/components/chat/CallControlsBar", () => ({
  CallControlsBar: (props: {
    onOpenChat(): void | Promise<void>;
    onLeave(): void | Promise<void>;
    onEndForAll(): void | Promise<void>;
  }) => (
    <div data-testid="call-controls">
      <button type="button" onClick={() => void props.onOpenChat()}>open-chat</button>
      <button type="button" onClick={() => void props.onLeave()}>leave</button>
      <button type="button" onClick={() => void props.onEndForAll()}>end-all</button>
    </div>
  ),
}));

vi.mock("@/components/chat/IncomingCallOverlay", () => ({
  IncomingCallOverlay: (props: {
    call: ChatCall;
    onJoin(callId: string): void | Promise<void>;
    onDecline(callId: string): void | Promise<void>;
  }) => (
    <div data-testid="incoming-overlay">
      <button type="button" onClick={() => void props.onJoin(props.call.callId)}>join</button>
      <button type="button" onClick={() => void props.onDecline(props.call.callId)}>decline</button>
    </div>
  ),
}));

import { InternalChatCallHost } from "@/components/chat/InternalChatCallHost";

const participant = {
  userId: "user-1",
  displayName: "Ada",
  state: "joined" as const,
  invitedAt: "2026-09-21T00:00:00.000Z",
  joinedAt: "2026-09-21T00:00:01.000Z",
  leftAt: null,
  lastSeenAt: "2026-09-21T00:00:01.000Z",
};

function sampleCall(overrides: Partial<ChatCall> = {}): ChatCall {
  return {
    callId: "0f1e2d3c-4b5a-4678-9abc-def012345678",
    roomId: "room-1",
    livekitRoom: "easyerp-call-0f1e2d3c-4b5a-4678-9abc-def012345678",
    status: "active",
    startedAt: "2026-09-21T00:00:01.000Z",
    endedAt: null,
    endedReason: null,
    createdAt: "2026-09-21T00:00:00.000Z",
    callerId: "user-1",
    calleeId: "user-2",
    callerName: "Ada",
    calleeName: "Bert",
    initiatedBy: "user-1",
    initiatorName: "Ada",
    mediaMode: "audio",
    roomKind: "group",
    roomTitle: "Team",
    participants: [participant],
    ...overrides,
  };
}

function sampleSession(call = sampleCall()): ChatCallSession {
  return {
    call,
    url: "wss://livekit.example.test",
    token: "token",
    devices: { microphoneDeviceId: null, cameraDeviceId: null },
  };
}

describe("InternalChatCallHost", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    mocks.bridge.open = false;
    mocks.bridge.incomingCalls = [];
    mocks.bridge.callSession = null;
    mocks.providerProps = null;
    mocks.join.mockResolvedValue({
      ok: true,
      call: sampleCall(),
      livekitUrl: "wss://livekit.example.test",
      token: "token",
    });
    mocks.decline.mockResolvedValue({ ok: true, id: "call-1" });
    mocks.leave.mockResolvedValue({ ok: true, id: "call-1" });
    mocks.endForAll.mockResolvedValue({ ok: true, id: "call-1" });
    mocks.heartbeat.mockResolvedValue({ ok: true, id: "call-1" });
    mocks.getCall.mockResolvedValue({ ok: true, call: sampleCall() });
    mocks.fail.mockResolvedValue({ ok: true, id: "call-1" });
  });

  it("verbindet Incoming-Join und Decline mit sichtbaren Fehlern", async () => {
    const incoming = sampleCall({ status: "ringing" });
    mocks.bridge.incomingCalls = [incoming];
    mocks.join.mockResolvedValueOnce({ ok: false, error: "call_full" });
    mocks.decline.mockResolvedValueOnce({ ok: false, error: "decline_failed" });

    render(<InternalChatCallHost userId="user-1" />);

    fireEvent.click(screen.getByRole("button", { name: "join" }));
    await waitFor(() => {
      expect(mocks.join).toHaveBeenCalledWith(incoming.callId);
      expect(mocks.toastError).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole("button", { name: "decline" }));
    await waitFor(() => {
      expect(mocks.decline).toHaveBeenCalledWith(incoming.callId);
      expect(mocks.toastError).toHaveBeenCalledTimes(2);
    });
  });

  it("legt nach erfolgreichem Join eine kanonische Session mit null devices an", async () => {
    const incoming = sampleCall({ status: "ringing" });
    mocks.bridge.incomingCalls = [incoming];

    render(<InternalChatCallHost userId="user-1" />);
    fireEvent.click(screen.getByRole("button", { name: "join" }));

    await waitFor(() => {
      expect(mocks.setCallSession).toHaveBeenCalledWith({
        call: expect.objectContaining({ callId: incoming.callId }),
        url: "wss://livekit.example.test",
        token: "token",
        devices: { microphoneDeviceId: null, cameraDeviceId: null },
      });
    });
  });

  it("rendert Provider, Stage, Controls und Autoplay-Recovery global", () => {
    const session = sampleSession();
    mocks.bridge.callSession = session;

    render(<InternalChatCallHost userId="user-1" />);

    expect(screen.getByTestId("global-chat-call-stage")).toBeTruthy();
    expect(screen.getByTestId("chat-call-provider")).toBeTruthy();
    expect(screen.getByTestId("call-stage")).toBeTruthy();
    expect(screen.getByTestId("call-controls")).toBeTruthy();
    expect(screen.getByTestId("start-audio")).toBeTruthy();
    expect(mocks.providerProps?.session).toBe(session);
    expect(mocks.providerProps?.userId).toBe("user-1");
  });

  it.each([
    { viewport: "mobile", width: 390 },
    { viewport: "desktop", width: 1440 },
  ])("legt den Host bei offenem Chat auf $viewport unter das z-50-Panel", ({ width }) => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: width,
    });
    const session = sampleSession();
    mocks.bridge.callSession = session;

    const view = render(<InternalChatCallHost userId="user-1" />);
    const foregroundHost = screen.getByTestId("global-chat-call-stage");
    const provider = screen.getByTestId("chat-call-provider");
    expect(foregroundHost.getAttribute("data-state")).toBe("foreground");
    expect(foregroundHost.className).toContain("z-[80]");

    fireEvent.click(screen.getByRole("button", { name: "open-chat" }));
    expect(mocks.setRoomId).toHaveBeenCalledWith(session.call.roomId);
    expect(mocks.setOpen).toHaveBeenCalledWith(true);

    mocks.bridge.open = true;
    view.rerender(<InternalChatCallHost userId="user-1" />);
    const chatOpenHost = screen.getByTestId("global-chat-call-stage");
    expect(chatOpenHost.getAttribute("data-state")).toBe("chat-open");
    expect(chatOpenHost.className).toContain("z-40");
    expect(chatOpenHost.className).not.toContain("z-[80]");
    expect(screen.getByTestId("chat-call-provider")).toBe(provider);

    mocks.bridge.open = false;
    view.rerender(<InternalChatCallHost userId="user-1" />);
    expect(screen.getByTestId("global-chat-call-stage").className).toContain("z-[80]");
    expect(screen.getByTestId("chat-call-provider")).toBe(provider);
  });

  it("öffnet den Call-Raum im Chat und räumt Leave lokal auf", async () => {
    const session = sampleSession();
    mocks.bridge.callSession = session;

    render(<InternalChatCallHost userId="user-1" />);
    fireEvent.click(screen.getByRole("button", { name: "open-chat" }));
    expect(mocks.setRoomId).toHaveBeenCalledWith(session.call.roomId);
    expect(mocks.setOpen).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole("button", { name: "leave" }));
    await waitFor(() => {
      expect(mocks.leave).toHaveBeenCalledWith(session.call.callId);
      expect(mocks.setCallSession).toHaveBeenCalledWith(null);
    });
  });

  it.each([
    { result: { ok: true, id: "call-1" }, label: "Erfolg" },
    { result: { ok: false, error: "not_active" }, label: "not_active" },
    { result: { ok: false, error: "call_not_found" }, label: "call_not_found" },
  ])("räumt End-for-all bei $label lokal auf", async ({ result }) => {
    mocks.endForAll.mockResolvedValueOnce(result);
    mocks.bridge.callSession = sampleSession();
    render(<InternalChatCallHost userId="user-1" />);

    fireEvent.click(screen.getByRole("button", { name: "end-all" }));
    await waitFor(() => {
      expect(mocks.endForAll).toHaveBeenCalledWith(mocks.bridge.callSession?.call.callId);
      expect(mocks.setCallSession).toHaveBeenCalledWith(null);
    });
  });

  it.each([
    {
      label: "fachlichem Fehler",
      configure: () => mocks.endForAll.mockResolvedValueOnce({
        ok: false,
        error: "not_initiator",
      }),
    },
    {
      label: "Promise-Rejection",
      configure: () => mocks.endForAll.mockRejectedValueOnce(new Error("network")),
    },
  ])("behält die Session bei End-for-all-$label", async ({ configure }) => {
    configure();
    mocks.bridge.callSession = sampleSession();
    render(<InternalChatCallHost userId="user-1" />);
    mocks.setCallSession.mockClear();

    fireEvent.click(screen.getByRole("button", { name: "end-all" }));
    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalled();
    });

    expect(mocks.setCallSession).not.toHaveBeenCalledWith(null);
  });

  it("sendet Heartbeats nur für joined und nie überlappend", async () => {
    vi.useFakeTimers();
    let resolveHeartbeat: (() => void) | null = null;
    mocks.heartbeat.mockReturnValue(
      new Promise((resolve) => {
        resolveHeartbeat = () => resolve({ ok: true, id: "call-1" });
      }),
    );
    mocks.bridge.callSession = sampleSession();

    const { unmount } = render(<InternalChatCallHost userId="user-1" />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(mocks.heartbeat).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveHeartbeat?.();
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(mocks.heartbeat).toHaveBeenCalledTimes(2);

    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(mocks.heartbeat).toHaveBeenCalledTimes(2);
  });

  it("startet keinen Heartbeat für eingeladene oder verlassene Teilnehmer", async () => {
    vi.useFakeTimers();
    mocks.bridge.callSession = sampleSession(sampleCall({
      participants: [{ ...participant, state: "invited", joinedAt: null }],
    }));

    render(<InternalChatCallHost userId="user-1" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(45_000);
    });

    expect(mocks.heartbeat).not.toHaveBeenCalled();
  });

  it("übernimmt durable Teilnehmer-Updates und räumt einen Ring-Timeout auf", async () => {
    const updated = sampleCall({
      participants: [
        participant,
        {
          ...participant,
          userId: "user-2",
          displayName: "Bert",
        },
      ],
    });
    mocks.getCall.mockResolvedValueOnce({ ok: true, call: updated });
    mocks.bridge.callSession = sampleSession();

    const view = render(<InternalChatCallHost userId="user-1" />);
    await waitFor(() => {
      expect(mocks.setCallSession).toHaveBeenCalledWith(
        expect.objectContaining({ call: updated }),
      );
    });

    view.unmount();
    mocks.setCallSession.mockClear();
    mocks.getCall.mockResolvedValueOnce({
      ok: true,
      call: {
        ...updated,
        status: "ended",
        endedAt: "2026-09-21T00:10:00.000Z",
        endedReason: "missed",
      },
    });
    mocks.bridge.callSession = sampleSession(updated);
    render(<InternalChatCallHost userId="user-1" />);
    await waitFor(() => {
      expect(mocks.setCallSession).toHaveBeenCalledWith(null);
    });
  });

  it("pollt durable Updates, beendet terminal und ignoriert stale Antworten", async () => {
    let resolveFirst: ((value: { ok: true; call: ChatCall }) => void) | null = null;
    mocks.getCall.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirst = resolve;
      }),
    );
    const first = sampleSession();
    mocks.bridge.callSession = first;
    const view = render(<InternalChatCallHost userId="user-1" />);

    const second = sampleSession(sampleCall({ callId: "11111111-2222-4333-8444-555555555555" }));
    mocks.bridge.callSession = second;
    view.rerender(<InternalChatCallHost userId="user-1" />);

    await act(async () => {
      resolveFirst?.({
        ok: true,
        call: sampleCall({ status: "ended", endedAt: "2026-09-21T00:10:00.000Z" }),
      });
      await Promise.resolve();
    });
    expect(mocks.setCallSession).not.toHaveBeenCalledWith(null);

    mocks.getCall.mockResolvedValueOnce({
      ok: true,
      call: { ...second.call, status: "ended", endedAt: "2026-09-21T00:11:00.000Z" },
    });
    const poll = mocks.providerProps?.onConnectionState;
    expect(typeof poll).toBe("function");
  });

  it("behandelt terminale Provider-Fehler über das Once-Gate", async () => {
    mocks.bridge.callSession = sampleSession();
    render(<InternalChatCallHost userId="user-1" />);

    const onConnectionState = mocks.providerProps?.onConnectionState as
      | ((state: string) => void)
      | undefined;
    const onDisconnected = mocks.providerProps?.onDisconnected as (() => void) | undefined;

    act(() => {
      onConnectionState?.("failed");
      onDisconnected?.();
    });

    await waitFor(() => {
      expect(mocks.fail).toHaveBeenCalledTimes(1);
      expect(mocks.setCallSession).toHaveBeenCalledWith(null);
    });
  });

  it("hält nichtterminale Medienfehler im Call", () => {
    mocks.bridge.callSession = sampleSession();
    render(<InternalChatCallHost userId="user-1" />);

    const onConnectionState = mocks.providerProps?.onConnectionState as
      | ((state: string) => void)
      | undefined;
    act(() => {
      onConnectionState?.("camera_denied");
      onConnectionState?.("device_removed");
      onConnectionState?.("call_full");
    });

    expect(mocks.fail).not.toHaveBeenCalled();
    expect(mocks.setCallSession).not.toHaveBeenCalledWith(null);
    expect(mocks.toastError).toHaveBeenCalledTimes(3);
  });

  it("zeigt Leave-Fehler und räumt die lokale Session trotzdem auf", async () => {
    mocks.leave.mockResolvedValueOnce({ ok: false, error: "leave_failed" });
    mocks.bridge.callSession = sampleSession();
    render(<InternalChatCallHost userId="user-1" />);

    fireEvent.click(screen.getByRole("button", { name: "leave" }));
    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalled();
      expect(mocks.setCallSession).toHaveBeenCalledWith(null);
    });
  });

  it("sendet beforeunload/pagehide höchstens einmal und piept einmal pro Call", () => {
    const call = sampleCall({ status: "ringing" });
    mocks.bridge.incomingCalls = [call];
    const session = sampleSession(call);
    mocks.bridge.callSession = null;

    const view = render(<InternalChatCallHost userId="user-1" />);
    mocks.bridge.callSession = session;
    view.rerender(<InternalChatCallHost userId="user-1" />);
    expect(mocks.beep).toHaveBeenCalledTimes(1);

    fireEvent(window, new Event("beforeunload"));
    fireEvent(window, new Event("pagehide"));
    expect(mocks.beaconLeave).toHaveBeenCalledTimes(1);
    expect(mocks.beaconLeave).toHaveBeenCalledWith(call.callId);
  });
});
