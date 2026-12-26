/** @vitest-environment jsdom */

import { act, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ConnectionState, MediaDeviceFailure, RoomEvent } from "livekit-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatCall } from "@/lib/chat/chat-call-types";
import type { CallUiConnectionState } from "@/lib/chat/call-connection-state";
import {
  ChatCallProvider,
  type ChatCallSession,
} from "../ChatCallProvider";

const { liveKitRoomProps, roomContextRef, createMockRoom } = vi.hoisted(() => {
  type EventHandler = (...args: unknown[]) => void;

  const liveKitRoomProps: Array<Record<string, unknown>> = [];

  function createMockRoom(initialState = "disconnected") {
    const eventHandlers = new Map<string, Set<EventHandler>>();
    const room = {
      state: initialState,
      on: vi.fn((event: string, handler: EventHandler) => {
        if (!eventHandlers.has(event)) {
          eventHandlers.set(event, new Set());
        }
        eventHandlers.get(event)!.add(handler);
        return room;
      }),
      off: vi.fn((event: string, handler: EventHandler) => {
        eventHandlers.get(event)?.delete(handler);
        return room;
      }),
      emit(event: string, ...args: unknown[]) {
        for (const handler of eventHandlers.get(event) ?? []) {
          handler(...args);
        }
      },
    };
    return room;
  }

  const roomContextRef = { current: createMockRoom() };

  return {
    liveKitRoomProps,
    roomContextRef,
    createMockRoom,
  };
});

vi.mock("@livekit/components-react", () => ({
  LiveKitRoom: (props: Record<string, unknown>) => {
    liveKitRoomProps.push(props);
    const onError = props.onError as ((error: Error) => void) | undefined;
    const onMediaDeviceFailure = props.onMediaDeviceFailure as
      | ((failure?: MediaDeviceFailure, kind?: MediaDeviceKind) => void)
      | undefined;
    const onDisconnected = props.onDisconnected as (() => void) | undefined;

    return (
      <div data-testid="livekit-room-mock">
        <button
          type="button"
          data-testid="simulate-connecting"
          onClick={() => {
            roomContextRef.current.state = "connecting";
            roomContextRef.current.emit(
              RoomEvent.ConnectionStateChanged,
              ConnectionState.Connecting,
            );
          }}
        >
          connecting
        </button>
        <button
          type="button"
          data-testid="simulate-connected"
          onClick={() => {
            roomContextRef.current.state = "connected";
            roomContextRef.current.emit(
              RoomEvent.ConnectionStateChanged,
              ConnectionState.Connected,
            );
          }}
        >
          connect
        </button>
        <button
          type="button"
          data-testid="simulate-connection-disconnected"
          onClick={() => {
            roomContextRef.current.state = "disconnected";
            roomContextRef.current.emit(
              RoomEvent.ConnectionStateChanged,
              ConnectionState.Disconnected,
            );
          }}
        >
          connection-disconnected
        </button>
        <button
          type="button"
          data-testid="simulate-reconnecting"
          onClick={() => {
            roomContextRef.current.state = "reconnecting";
            roomContextRef.current.emit(
              RoomEvent.ConnectionStateChanged,
              ConnectionState.Reconnecting,
            );
          }}
        >
          reconnect
        </button>
        <button
          type="button"
          data-testid="simulate-disconnected"
          onClick={() => onDisconnected?.()}
        >
          disconnect
        </button>
        <button
          type="button"
          data-testid="simulate-connect-error"
          onClick={() => onError?.(new Error("livekit_unreachable"))}
        >
          connect-error
        </button>
        <button
          type="button"
          data-testid="simulate-camera-denied"
          onClick={() =>
            onMediaDeviceFailure?.(MediaDeviceFailure.PermissionDenied, "videoinput")
          }
        >
          camera-denied
        </button>
        {props.children as React.ReactNode}
      </div>
    );
  },
  RoomAudioRenderer: () => <div data-testid="room-audio-renderer" />,
  useRoomContext: () => roomContextRef.current,
}));

function sampleCall(overrides: Partial<ChatCall> = {}): ChatCall {
  return {
    callId: "call-1",
    roomId: "room-1",
    callerId: "user-caller",
    calleeId: "user-callee",
    livekitRoom: "lk-room-1",
    status: "active",
    startedAt: "2026-09-09T10:01:00.000Z",
    endedAt: null,
    endedReason: null,
    createdAt: "2026-09-09T10:00:00.000Z",
    callerName: "Jonas Weber",
    calleeName: "Max Mustermann",
    mediaMode: "audio",
    ...overrides,
  };
}

function sampleSession(overrides: Partial<ChatCallSession> = {}): ChatCallSession {
  return {
    call: sampleCall(),
    url: "wss://livekit.example.test",
    token: "lk-token-secret",
    devices: {
      microphoneDeviceId: null,
      cameraDeviceId: null,
    },
    ...overrides,
  };
}

function renderProvider(session: ChatCallSession) {
  const onConnectionState = vi.fn<(state: CallUiConnectionState) => void>();
  const onDisconnected = vi.fn();

  const view = render(
    <ChatCallProvider
      session={session}
      userId="user-local"
      onConnectionState={onConnectionState}
      onDisconnected={onDisconnected}
    >
      <div data-testid="provider-child">stage</div>
    </ChatCallProvider>,
  );

  return {
    ...view,
    onConnectionState,
    onDisconnected,
    rerenderSession(nextSession: ChatCallSession) {
      view.rerender(
        <ChatCallProvider
          session={nextSession}
          userId="user-local"
          onConnectionState={onConnectionState}
          onDisconnected={onDisconnected}
        >
          <div data-testid="provider-child">stage</div>
        </ChatCallProvider>,
      );
    },
  };
}

describe("ChatCallProvider", () => {
  beforeEach(() => {
    liveKitRoomProps.length = 0;
    roomContextRef.current = createMockRoom("disconnected");
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("verbindet Audio-Anrufe mit Mikro an, Kamera aus", () => {
    renderProvider(sampleSession());

    const props = liveKitRoomProps.at(-1);
    expect(props?.serverUrl).toBe("wss://livekit.example.test");
    expect(props?.token).toBe("lk-token-secret");
    expect(props?.connect).toBe(true);
    expect(props?.audio).toBe(true);
    expect(props?.video).toBe(false);
  });

  it("aktiviert die Kamera nur bei Video-Anrufen", () => {
    renderProvider(
      sampleSession({
        call: sampleCall({ mediaMode: "video" }),
      }),
    );

    const props = liveKitRoomProps.at(-1);
    expect(props?.video).toBe(true);
  });

  it("setzt adaptiveStream und dynacast für Gruppenräume", () => {
    renderProvider(sampleSession());

    const options = liveKitRoomProps.at(-1)?.options as Record<string, unknown>;
    expect(options.adaptiveStream).toBe(true);
    expect(options.dynacast).toBe(true);
  });

  it("übergibt Geräte-IDs nur wenn gesetzt", () => {
    renderProvider(
      sampleSession({
        devices: {
          microphoneDeviceId: "mic-1",
          cameraDeviceId: "cam-1",
        },
      }),
    );

    const options = liveKitRoomProps.at(-1)?.options as {
      audioCaptureDefaults?: { deviceId?: string };
      videoCaptureDefaults?: { deviceId?: string };
    };
    expect(options.audioCaptureDefaults).toEqual({ deviceId: "mic-1" });
    expect(options.videoCaptureDefaults).toEqual({ deviceId: "cam-1" });
  });

  it("lässt Geräte-Defaults weg wenn keine IDs gewählt sind", () => {
    renderProvider(sampleSession());

    const options = liveKitRoomProps.at(-1)?.options as {
      audioCaptureDefaults?: unknown;
      videoCaptureDefaults?: unknown;
    };
    expect(options.audioCaptureDefaults).toBeUndefined();
    expect(options.videoCaptureDefaults).toBeUndefined();
  });

  it("rendert RoomAudioRenderer und Kinder", () => {
    renderProvider(sampleSession());

    expect(screen.getByTestId("room-audio-renderer")).toBeTruthy();
    expect(screen.getByTestId("provider-child")).toBeTruthy();
  });

  it("meldet beim Initial-Mount kein synthetisches disconnected", () => {
    const { onConnectionState } = renderProvider(sampleSession());

    expect(onConnectionState).not.toHaveBeenCalledWith("disconnected");
  });

  it("setzt active-state bei Room-Swap zurück und meldet neuen Room korrekt", async () => {
    const oldRoom = roomContextRef.current;
    const { onConnectionState, rerenderSession } = renderProvider(sampleSession());

    await act(async () => {
      oldRoom.state = "connected";
      oldRoom.emit(RoomEvent.ConnectionStateChanged, ConnectionState.Connected);
    });
    expect(onConnectionState).toHaveBeenCalledWith("connected");

    const newRoom = createMockRoom("disconnected");
    roomContextRef.current = newRoom;
    rerenderSession(sampleSession({ call: sampleCall({ callId: "call-2" }) }));

    expect(oldRoom.off).toHaveBeenCalledWith(
      RoomEvent.ConnectionStateChanged,
      expect.any(Function),
    );

    onConnectionState.mockClear();

    await act(async () => {
      newRoom.emit(RoomEvent.ConnectionStateChanged, ConnectionState.Disconnected);
    });
    expect(onConnectionState).not.toHaveBeenCalledWith("disconnected");

    await act(async () => {
      newRoom.emit(RoomEvent.ConnectionStateChanged, ConnectionState.Connecting);
    });
    await act(async () => {
      newRoom.emit(RoomEvent.ConnectionStateChanged, ConnectionState.Disconnected);
    });

    expect(onConnectionState.mock.calls.map(([state]) => state)).toEqual([
      "connecting",
      "disconnected",
    ]);
  });

  it("liefert connecting, connected und disconnected in der Event-Reihenfolge", async () => {
    const { onConnectionState } = renderProvider(sampleSession());

    await act(async () => {
      screen.getByTestId("simulate-connecting").click();
    });
    await act(async () => {
      screen.getByTestId("simulate-connected").click();
    });
    await act(async () => {
      screen.getByTestId("simulate-connection-disconnected").click();
    });

    expect(onConnectionState.mock.calls.map(([state]) => state)).toEqual([
      "connecting",
      "connected",
      "disconnected",
    ]);
  });

  it("mappt Room-Verbindungszustände über P1 ohne Render-Side-Effects", async () => {
    const { onConnectionState } = renderProvider(sampleSession());

    await act(async () => {
      screen.getByTestId("simulate-connected").click();
    });

    expect(onConnectionState).toHaveBeenCalledWith("connected");

    await act(async () => {
      screen.getByTestId("simulate-reconnecting").click();
    });

    expect(onConnectionState).toHaveBeenCalledWith("reconnecting");
  });

  it("ruft onDisconnected genau einmal auf", async () => {
    const { onDisconnected } = renderProvider(sampleSession());

    await act(async () => {
      screen.getByTestId("simulate-disconnected").click();
    });

    expect(onDisconnected).toHaveBeenCalledTimes(1);
  });

  it("meldet Server-Fehler und Kamera-Verweigerung sinnvoll", async () => {
    const { onConnectionState } = renderProvider(
      sampleSession({
        call: sampleCall({ mediaMode: "video" }),
      }),
    );

    await act(async () => {
      screen.getByTestId("simulate-connect-error").click();
    });
    expect(onConnectionState).toHaveBeenCalledWith("server_unavailable");

    await act(async () => {
      screen.getByTestId("simulate-camera-denied").click();
    });
    expect(onConnectionState).toHaveBeenCalledWith("camera_denied");
  });

  it("importiert keine LiveKit-Styles", () => {
    const source = readFileSync(
      join(process.cwd(), "src/components/chat/ChatCallProvider.tsx"),
      "utf8",
    );
    expect(source).not.toContain("@livekit/components-styles");
  });

  it("exportiert ChatCallSession als Typ für Bridge-Integration", () => {
    const session: ChatCallSession = sampleSession();
    expect(session.call.callId).toBe("call-1");
    expect(session.url).toBe("wss://livekit.example.test");
    expect(session.token).toBe("lk-token-secret");
    expect(session.devices.microphoneDeviceId).toBeNull();
  });
});
