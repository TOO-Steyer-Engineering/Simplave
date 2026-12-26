/** @vitest-environment jsdom */

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  connectSteps,
  createdRooms,
  MockLocalParticipant,
  MockRemoteTrackPublication,
  MockRemoteTrack,
  MockRemoteParticipant,
  MockRoom,
} = vi.hoisted(() => {
  type EventHandler = (...args: unknown[]) => void;

  const connectSteps: string[] = [];
  const createdRooms: MockRoom[] = [];

  class MockLocalParticipant {
    static nextError: Error | null = null;

    setMicrophoneEnabled = vi.fn(async (enabled: boolean) => {
      connectSteps.push(`mic:${enabled}`);
      if (MockLocalParticipant.nextError) {
        throw MockLocalParticipant.nextError;
      }
    });
  }

  class MockRemoteTrackPublication {
    trackSid = "pub-track-1";
  }

  class MockRemoteTrack {
    sid = "track-1";
    kind = "audio";
    attach = vi.fn((element: HTMLAudioElement) => {
      element.setAttribute("data-attached", "true");
    });
    detach = vi.fn((element?: HTMLMediaElement) => {
      element?.removeAttribute("data-attached");
    });
  }

  class MockRemoteParticipant {
    identity = "remote-user";
  }

  class MockRoom {
    static nextConnectError: Error | null = null;
    static nextStartAudioError: Error | null = null;
    static nextConnectDelayMs = 0;

    localParticipant = new MockLocalParticipant();
    state = "disconnected";
    private handlers = new Map<string, Set<EventHandler>>();

    connect = vi.fn(async (url: string, token: string) => {
      connectSteps.push(`connect:${url.length}:${token.length}`);
      if (MockRoom.nextConnectDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, MockRoom.nextConnectDelayMs));
        MockRoom.nextConnectDelayMs = 0;
      }
      if (MockRoom.nextConnectError) {
        throw MockRoom.nextConnectError;
      }
    });

    disconnect = vi.fn(async () => {
      connectSteps.push("disconnect");
    });

    startAudio = vi.fn(async () => {
      connectSteps.push("startAudio");
      if (MockRoom.nextStartAudioError) {
        throw MockRoom.nextStartAudioError;
      }
    });

    on = vi.fn((event: string, handler: EventHandler) => {
      const set = this.handlers.get(event) ?? new Set<EventHandler>();
      set.add(handler);
      this.handlers.set(event, set);
    });

    off = vi.fn((event: string, handler: EventHandler) => {
      const set = this.handlers.get(event);
      set?.delete(handler);
    });

    emit(event: string, ...args: unknown[]) {
      for (const handler of this.handlers.get(event) ?? []) {
        handler(...args);
      }
    }

    listenerCount(event: string): number {
      return this.handlers.get(event)?.size ?? 0;
    }

    constructor() {
      createdRooms.push(this);
    }
  }

  return {
    connectSteps,
    createdRooms,
    MockLocalParticipant,
    MockRemoteTrackPublication,
    MockRemoteTrack,
    MockRemoteParticipant,
    MockRoom,
  };
});

vi.mock("livekit-client", () => ({
  Room: MockRoom,
  RoomEvent: {
    TrackSubscribed: "trackSubscribed",
    TrackUnsubscribed: "trackUnsubscribed",
    ConnectionStateChanged: "connectionStateChanged",
    Disconnected: "disconnected",
  },
  ConnectionState: {
    Disconnected: "disconnected",
    Connecting: "connecting",
    Connected: "connected",
    Reconnecting: "reconnecting",
    SignalReconnecting: "signalReconnecting",
  },
  Track: {
    Kind: {
      Audio: "audio",
      Video: "video",
    },
  },
}));

import { useLivekitAudio } from "../use-livekit-audio";

function latestRoom(): MockRoom {
  const room = createdRooms.at(-1);
  if (!room) throw new Error("expected mock room");
  return room;
}

describe("useLivekitAudio", () => {
  beforeEach(() => {
    connectSteps.length = 0;
    createdRooms.length = 0;
    MockRoom.nextConnectError = null;
    MockRoom.nextStartAudioError = null;
    MockRoom.nextConnectDelayMs = 0;
    MockLocalParticipant.nextError = null;
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("verbindet vor der Mikrofon-Publikation und startet Audio danach", async () => {
    const { result } = renderHook(() => useLivekitAudio());

    await act(async () => {
      await result.current.connect("wss://rtc.example.test", "token-value");
    });

    expect(connectSteps).toEqual([
      "connect:22:11",
      "mic:true",
      "startAudio",
    ]);
    expect(latestRoom().connect).toHaveBeenCalledWith("wss://rtc.example.test", "token-value");
    expect(latestRoom().localParticipant.setMicrophoneEnabled).toHaveBeenCalledWith(true);
    expect(latestRoom().startAudio).toHaveBeenCalledTimes(1);
    expect(result.current.connectionState).toBe("connected");
    expect(result.current.failureKind).toBeNull();
  });

  it("hängt Remote-Audio-Tracks an ein verstecktes Audio-Element an", async () => {
    const { result } = renderHook(() => useLivekitAudio());

    await act(async () => {
      await result.current.connect("wss://rtc.example.test", "token");
    });

    const room = latestRoom();
    const track = new MockRemoteTrack();
    const publication = new MockRemoteTrackPublication();
    const participant = new MockRemoteParticipant();

    act(() => {
      room.emit("trackSubscribed", track, publication, participant);
    });

    const audio = document.querySelector<HTMLAudioElement>(
      "[data-livekit-remote-audio] audio",
    );
    expect(audio).toBeTruthy();
    expect(audio?.autoplay).toBe(true);
    expect(track.attach).toHaveBeenCalledWith(audio);
    expect(document.querySelectorAll("[data-livekit-remote-audio] audio")).toHaveLength(1);

    act(() => {
      room.emit("trackSubscribed", track, publication, participant);
    });

    expect(document.querySelectorAll("[data-livekit-remote-audio] audio")).toHaveLength(1);
  });

  it("löst Remote-Audio beim TrackUnsubscribed wieder", async () => {
    const { result } = renderHook(() => useLivekitAudio());

    await act(async () => {
      await result.current.connect("wss://rtc.example.test", "token");
    });

    const room = latestRoom();
    const track = new MockRemoteTrack();
    const publication = new MockRemoteTrackPublication();
    const participant = new MockRemoteParticipant();

    act(() => {
      room.emit("trackSubscribed", track, publication, participant);
    });

    const audio = document.querySelector<HTMLAudioElement>(
      "[data-livekit-remote-audio] audio",
    );
    expect(audio).toBeTruthy();

    act(() => {
      room.emit("trackUnsubscribed", track, publication, participant);
    });

    expect(track.detach).toHaveBeenCalledWith(audio);
    expect(document.querySelector("[data-livekit-remote-audio] audio")).toBeNull();
  });

  it("spiegelt Reconnect-Zustände ohne Fehlerklassifikation", async () => {
    const { result } = renderHook(() => useLivekitAudio());

    await act(async () => {
      await result.current.connect("wss://rtc.example.test", "token");
    });

    const room = latestRoom();

    act(() => {
      room.emit("connectionStateChanged", "reconnecting");
    });
    expect(result.current.connectionState).toBe("reconnecting");
    expect(result.current.failureKind).toBeNull();

    act(() => {
      room.emit("connectionStateChanged", "signalReconnecting");
    });
    expect(result.current.connectionState).toBe("reconnecting");
    expect(result.current.failureKind).toBeNull();

    act(() => {
      room.emit("connectionStateChanged", "connected");
    });
    expect(result.current.connectionState).toBe("connected");
    expect(result.current.failureKind).toBeNull();
  });

  it("klassifiziert Signaling-Fehler separat von Mikrofon-Fehlern", async () => {
    const { result } = renderHook(() => useLivekitAudio());

    MockRoom.nextConnectError = new Error("signaling failed");

    await act(async () => {
      await expect(
        result.current.connect("wss://rtc.example.test", "token"),
      ).rejects.toThrow("signaling failed");
    });

    expect(result.current.failureKind).toBe("connection_failed");
    expect(latestRoom().localParticipant.setMicrophoneEnabled).not.toHaveBeenCalled();

    MockRoom.nextConnectError = null;
    MockLocalParticipant.nextError = new DOMException("denied", "NotAllowedError");

    await act(async () => {
      await expect(
        result.current.connect("wss://rtc.example.test", "token"),
      ).rejects.toBeInstanceOf(DOMException);
    });

    expect(result.current.failureKind).toBe("microphone_denied");
    expect(connectSteps.filter((step) => step.startsWith("connect"))).toHaveLength(2);
    expect(connectSteps.filter((step) => step.startsWith("mic"))).toHaveLength(1);
  });

  it("behandelt Autoplay-Ablehnung nicht als Mikrofonfehler", async () => {
    const { result } = renderHook(() => useLivekitAudio());
    MockRoom.nextStartAudioError = new DOMException("NotAllowedError", "NotAllowedError");

    await act(async () => {
      await result.current.connect("wss://rtc.example.test", "token");
    });

    expect(result.current.connectionState).toBe("connected");
    expect(result.current.failureKind).toBeNull();
    expect(result.current.playbackBlocked).toBe(true);
  });

  it("setzt blockiertes Audio aus einer User-Geste fort", async () => {
    const { result } = renderHook(() => useLivekitAudio());
    MockRoom.nextStartAudioError = new DOMException("NotAllowedError", "NotAllowedError");

    await act(async () => {
      await result.current.connect("wss://rtc.example.test", "token");
    });
    expect(result.current.playbackBlocked).toBe(true);

    MockRoom.nextStartAudioError = null;
    await act(async () => {
      await expect(result.current.resumeAudio()).resolves.toBe(true);
    });

    expect(latestRoom().startAudio).toHaveBeenCalledTimes(2);
    expect(result.current.playbackBlocked).toBe(false);
  });

  it("räumt Listener, Audio-Elemente und Disconnect idempotent auf", async () => {
    const { result } = renderHook(() => useLivekitAudio());

    await act(async () => {
      await result.current.connect("wss://rtc.example.test", "token");
    });

    const room = latestRoom();
    const track = new MockRemoteTrack();
    const publication = new MockRemoteTrackPublication();
    const participant = new MockRemoteParticipant();

    act(() => {
      room.emit("trackSubscribed", track, publication, participant);
    });

    const subscribedHandlerCount = room.listenerCount("trackSubscribed");
    expect(subscribedHandlerCount).toBeGreaterThan(0);

    act(() => {
      result.current.disconnect();
      result.current.disconnect();
    });

    expect(room.disconnect).toHaveBeenCalledTimes(1);
    expect(room.off).toHaveBeenCalled();
    expect(track.detach).toHaveBeenCalled();
    expect(document.querySelector("[data-livekit-remote-audio]")).toBeNull();
    expect(result.current.connectionState).toBe("disconnected");
    expect(result.current.playbackBlocked).toBe(false);
  });

  it("fängt setMuted-Fehler ab ohne unhandled rejection", async () => {
    const { result } = renderHook(() => useLivekitAudio());

    await act(async () => {
      await result.current.connect("wss://rtc.example.test", "token");
    });

    MockLocalParticipant.nextError = new DOMException("denied", "NotAllowedError");

    await act(async () => {
      await expect(result.current.setMuted(true)).resolves.toBeUndefined();
    });

    expect(result.current.failureKind).toBe("microphone_denied");
    expect(result.current.connectionState).toBe("failed");
  });

  it("bricht eine laufende Verbindung beim Disconnect ab", async () => {
    MockRoom.nextConnectDelayMs = 20;
    const { result } = renderHook(() => useLivekitAudio());

    let connectPromise!: Promise<void>;
    act(() => {
      connectPromise = result.current.connect("wss://rtc.example.test", "token");
    });

    act(() => {
      result.current.disconnect();
    });

    await act(async () => {
      await connectPromise;
    });

    await waitFor(() => {
      expect(result.current.connectionState).toBe("disconnected");
    });
  });
});
