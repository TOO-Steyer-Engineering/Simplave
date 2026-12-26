/** @vitest-environment jsdom */

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { RoomEvent, Track, TrackEvent, type LocalParticipant, type Room } from "livekit-client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { ChatCall } from "@/lib/chat/chat-call-types";
import { appToast } from "@/lib/ui/app-toast";
import {
  CALL_CONTROLS_I18N,
  formatCallDeviceLabel,
  isCallInitiator,
  resolveCallInitiatorId,
  translateCallControls,
} from "../call-controls-i18n";
import { CallControlsBar } from "../CallControlsBar";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: {
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}));

type TrackListenerStore = {
  ended: Set<() => void>;
  publicationEnded: Set<() => void>;
};

const {
  localParticipantMock,
  roomMock,
  useLocalParticipantMock,
  useRoomContextMock,
  trackListeners,
  supportsAudioOutputSelectionMock,
  supportsScreenSharingMock,
  enumerateDevicesMock,
  roomEventHandlers,
  emitRoomEvent,
  screenSharePublication,
} = vi.hoisted(() => {
  const roomEventHandlers = new Map<string, Set<(...args: unknown[]) => void>>();
  const trackListeners: TrackListenerStore = {
    ended: new Set(),
    publicationEnded: new Set(),
  };

  const screenShareTrack = {
    on: vi.fn((event: string, handler: () => void) => {
      if (event === TrackEvent.Ended) {
        trackListeners.ended.add(handler);
      }
    }),
    off: vi.fn((event: string, handler: () => void) => {
      if (event === TrackEvent.Ended) {
        trackListeners.ended.delete(handler);
      }
    }),
  };

  const screenSharePublication = {
    track: screenShareTrack,
    on: vi.fn((event: string, handler: () => void) => {
      if (event === "ended") {
        trackListeners.publicationEnded.add(handler);
      }
    }),
    off: vi.fn((event: string, handler: () => void) => {
      if (event === "ended") {
        trackListeners.publicationEnded.delete(handler);
      }
    }),
  };

  const localParticipant = {
    identity: "user-caller",
    isMicrophoneEnabled: true,
    isCameraEnabled: false,
    isScreenShareEnabled: false,
    setMicrophoneEnabled: vi.fn(async (enabled: boolean) => {
      localParticipant.isMicrophoneEnabled = enabled;
      return undefined;
    }),
    setCameraEnabled: vi.fn(async (enabled: boolean) => {
      localParticipant.isCameraEnabled = enabled;
      return undefined;
    }),
    setScreenShareEnabled: vi.fn(async (enabled: boolean) => {
      localParticipant.isScreenShareEnabled = enabled;
      return undefined;
    }),
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.ScreenShare && localParticipant.isScreenShareEnabled) {
        return screenSharePublication;
      }
      return undefined;
    }),
  };

  const emitRoomEvent = (event: string, ...args: unknown[]) => {
    for (const handler of roomEventHandlers.get(event) ?? []) {
      handler(...args);
    }
  };

  const room = {
    switchActiveDevice: vi.fn(async () => true),
    getActiveDevice: vi.fn((kind: MediaDeviceKind) => {
      if (kind === "videoinput") return "cam-1";
      if (kind === "audiooutput") return "spk-1";
      return "mic-1";
    }),
    on: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
      const handlers = roomEventHandlers.get(event) ?? new Set();
      handlers.add(handler);
      roomEventHandlers.set(event, handlers);
    }),
    off: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
      roomEventHandlers.get(event)?.delete(handler);
    }),
  };

  return {
    localParticipantMock: localParticipant,
    roomMock: room,
    trackListeners,
    roomEventHandlers,
    emitRoomEvent,
    screenSharePublication,
    supportsAudioOutputSelectionMock: vi.fn(() => true),
    supportsScreenSharingMock: vi.fn(() => true),
    enumerateDevicesMock: vi.fn(async () => [
      {
        deviceId: "mic-1",
        kind: "audioinput",
        label: "Studio Mic",
        groupId: "g1",
        toJSON: () => ({}),
      } as MediaDeviceInfo,
      {
        deviceId: "cam-1",
        kind: "videoinput",
        label: "FaceCam",
        groupId: "g2",
        toJSON: () => ({}),
      } as MediaDeviceInfo,
      {
        deviceId: "spk-1",
        kind: "audiooutput",
        label: "Headphones",
        groupId: "g3",
        toJSON: () => ({}),
      } as MediaDeviceInfo,
    ]),
    useLocalParticipantMock: vi.fn(() => ({
      isMicrophoneEnabled: localParticipant.isMicrophoneEnabled,
      isCameraEnabled: localParticipant.isCameraEnabled,
      isScreenShareEnabled: localParticipant.isScreenShareEnabled,
      localParticipant: localParticipant as unknown as LocalParticipant,
    })),
    useRoomContextMock: vi.fn(() => room as unknown as Room),
  };
});

vi.mock("@livekit/components-react", () => ({
  useRoomContext: () => useRoomContextMock(),
  useLocalParticipant: () => useLocalParticipantMock(),
}));

vi.mock("livekit-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("livekit-client")>();
  return {
    ...actual,
    Room: {
      ...actual.Room,
      getLocalDevices: (...args: unknown[]) => enumerateDevicesMock(...args),
    },
    supportsAudioOutputSelection: () => supportsAudioOutputSelectionMock(),
  };
});

vi.mock("../call-controls-media", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../call-controls-media")>();
  return {
    ...actual,
    supportsScreenSharing: () => supportsScreenSharingMock(),
  };
});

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
    roomKind: "group",
    roomTitle: "Team Sync",
    initiatedBy: "user-caller",
    initiatorName: "Jonas Weber",
    mediaMode: "video",
    participants: [],
    ...overrides,
  };
}

function renderControls(
  props: Partial<{
    call: ChatCall;
    currentUserId: string;
    onOpenChat: () => void;
    onLeave: () => void;
    onEndForAll: () => void;
  }> = {},
) {
  const onOpenChat = props.onOpenChat ?? vi.fn();
  const onLeave = props.onLeave ?? vi.fn();
  const onEndForAll = props.onEndForAll ?? vi.fn();

  return render(
    <I18nProvider locale="de" messages={de}>
      <CallControlsBar
        call={props.call ?? sampleCall()}
        currentUserId={props.currentUserId ?? "user-caller"}
        onOpenChat={onOpenChat}
        onLeave={onLeave}
        onEndForAll={onEndForAll}
      />
    </I18nProvider>,
  );
}

function resetParticipantState() {
  localParticipantMock.isMicrophoneEnabled = true;
  localParticipantMock.isCameraEnabled = false;
  localParticipantMock.isScreenShareEnabled = false;
  trackListeners.ended.clear();
  trackListeners.publicationEnded.clear();
  roomEventHandlers.clear();
  vi.mocked(localParticipantMock.setMicrophoneEnabled).mockImplementation(async (enabled) => {
    localParticipantMock.isMicrophoneEnabled = enabled;
  });
  vi.mocked(localParticipantMock.setCameraEnabled).mockImplementation(async (enabled) => {
    localParticipantMock.isCameraEnabled = enabled;
  });
  vi.mocked(localParticipantMock.setScreenShareEnabled).mockImplementation(async (enabled) => {
    localParticipantMock.isScreenShareEnabled = enabled;
  });
  vi.mocked(localParticipantMock.setMicrophoneEnabled).mockClear();
  vi.mocked(localParticipantMock.setCameraEnabled).mockClear();
  vi.mocked(localParticipantMock.setScreenShareEnabled).mockClear();
  vi.mocked(localParticipantMock.getTrackPublication).mockClear();
  vi.mocked(roomMock.switchActiveDevice).mockClear();
  vi.mocked(appToast.error).mockClear();
  supportsAudioOutputSelectionMock.mockReturnValue(true);
  supportsScreenSharingMock.mockReturnValue(true);
}

describe("call-controls helpers", () => {
  it("nutzt initiatedBy und fällt defensiv auf callerId zurück", () => {
    expect(resolveCallInitiatorId(sampleCall())).toBe("user-caller");
    expect(resolveCallInitiatorId(sampleCall({ initiatedBy: "", callerId: "legacy" }))).toBe(
      "legacy",
    );
    expect(isCallInitiator(sampleCall(), "user-caller")).toBe(true);
    expect(isCallInitiator(sampleCall(), "user-callee")).toBe(false);
  });

  it("formatiert Gerätenamen ohne Roh-IDs", () => {
    const t = (key: string) => key;
    expect(
      formatCallDeviceLabel(
        { deviceId: "abc", kind: "audioinput", label: "", groupId: "g", toJSON: () => ({}) },
        0,
        "microphone",
        t,
      ),
    ).toBe("Mikrofon 1");
    expect(
      formatCallDeviceLabel(
        {
          deviceId: "abc",
          kind: "audioinput",
          label: "USB Mic",
          groupId: "g",
          toJSON: () => ({}),
        },
        0,
        "microphone",
        t,
      ),
    ).toBe("USB Mic");
  });
});

describe("CallControlsBar", () => {
  beforeEach(() => {
    resetParticipantState();
    enumerateDevicesMock.mockClear();
  });

  it("schaltet Mikrofon, Kamera und Screen-Share über LiveKit um", async () => {
    renderControls({ currentUserId: "user-caller" });

    fireEvent.click(screen.getByRole("button", { name: "Stumm" }));
    await waitFor(() => {
      expect(localParticipantMock.setMicrophoneEnabled).toHaveBeenCalledWith(false);
    });

    fireEvent.click(screen.getByRole("button", { name: "Kamera einschalten" }));
    await waitFor(() => {
      expect(localParticipantMock.setCameraEnabled).toHaveBeenCalledWith(true);
    });

    fireEvent.click(screen.getByRole("button", { name: "Bildschirm teilen" }));
    await waitFor(() => {
      expect(localParticipantMock.setScreenShareEnabled).toHaveBeenCalledWith(true);
    });
  });

  it("zeigt nicht-terminale Medienfehler als Toast und lässt Audio verbunden", async () => {
    vi.mocked(localParticipantMock.setCameraEnabled).mockRejectedValueOnce(
      new DOMException("denied", "NotAllowedError"),
    );

    renderControls();
    fireEvent.click(screen.getByRole("button", { name: "Kamera einschalten" }));

    await waitFor(() => {
      expect(appToast.error).toHaveBeenCalledWith(
        translateCallControls((key) => key, CALL_CONTROLS_I18N.failures.cameraDenied),
      );
    });
    expect(localParticipantMock.setMicrophoneEnabled).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Stumm" })).toBeTruthy();
  });

  it("klassifiziert Mikrofonfehler über P1 und zeigt verständliche Toasts", async () => {
    vi.mocked(localParticipantMock.setMicrophoneEnabled).mockRejectedValueOnce(
      new DOMException("denied", "NotAllowedError"),
    );
    renderControls();
    fireEvent.click(screen.getByRole("button", { name: "Stumm" }));
    await waitFor(() => {
      expect(appToast.error).toHaveBeenCalledWith(
        translateCallControls((key) => key, CALL_CONTROLS_I18N.failures.micDenied),
      );
    });

    vi.mocked(appToast.error).mockClear();
    vi.mocked(localParticipantMock.setMicrophoneEnabled).mockRejectedValueOnce(
      new DOMException("missing", "NotFoundError"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Stumm" }));
    await waitFor(() => {
      expect(appToast.error).toHaveBeenCalledWith(
        translateCallControls((key) => key, CALL_CONTROLS_I18N.failures.microphoneUnavailable),
      );
    });
  });

  it("synchronisiert natives Screen-Share-Ende einmalig mit false", async () => {
    localParticipantMock.isScreenShareEnabled = true;
    renderControls();

    for (const handler of trackListeners.ended) {
      handler();
    }

    await waitFor(() => {
      expect(localParticipantMock.setScreenShareEnabled).toHaveBeenCalledWith(false);
    });
    expect(localParticipantMock.setScreenShareEnabled).toHaveBeenCalledTimes(1);
  });

  it("ermöglicht Re-Share nach nativem Ende mit finalem aktivem Button", async () => {
    localParticipantMock.isScreenShareEnabled = true;
    const view = renderControls();

    for (const handler of trackListeners.ended) {
      handler();
    }

    await waitFor(() => {
      expect(localParticipantMock.setScreenShareEnabled).toHaveBeenCalledWith(false);
    });

    localParticipantMock.isScreenShareEnabled = false;
    view.rerender(
      <I18nProvider locale="de" messages={de}>
        <CallControlsBar
          call={sampleCall()}
          currentUserId="user-caller"
          onOpenChat={vi.fn()}
          onLeave={vi.fn()}
          onEndForAll={vi.fn()}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Bildschirm teilen" }));

    await waitFor(() => {
      expect(localParticipantMock.setScreenShareEnabled).toHaveBeenLastCalledWith(true);
    });

    localParticipantMock.isScreenShareEnabled = true;
    view.rerender(
      <I18nProvider locale="de" messages={de}>
        <CallControlsBar
          call={sampleCall()}
          currentUserId="user-caller"
          onOpenChat={vi.fn()}
          onLeave={vi.fn()}
          onEndForAll={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(screen.getByRole("button", { name: "Freigabe beenden" })).toBeTruthy();
  });

  it("hängt Listener nach verzögertem LocalTrackPublished an und reagiert auf Unpublished", async () => {
    renderControls();
    expect(trackListeners.ended.size).toBe(0);

    emitRoomEvent(RoomEvent.LocalTrackPublished, {
      ...screenSharePublication,
      source: Track.Source.ScreenShare,
    });

    await waitFor(() => {
      expect(trackListeners.ended.size).toBeGreaterThan(0);
    });

    localParticipantMock.isScreenShareEnabled = true;
    for (const handler of trackListeners.ended) {
      handler();
    }

    await waitFor(() => {
      expect(localParticipantMock.setScreenShareEnabled).toHaveBeenCalledWith(false);
    });

    vi.mocked(localParticipantMock.setScreenShareEnabled).mockClear();
    localParticipantMock.isScreenShareEnabled = true;
    emitRoomEvent(RoomEvent.LocalTrackUnpublished, {
      source: Track.Source.ScreenShare,
    });

    await waitFor(() => {
      expect(localParticipantMock.setScreenShareEnabled).toHaveBeenCalledWith(false);
    });
  });

  it("detacht Screen-Share-Listener beim Unmount", () => {
    localParticipantMock.isScreenShareEnabled = true;
    const { unmount } = renderControls();

    expect(trackListeners.ended.size).toBeGreaterThan(0);

    unmount();

    expect(trackListeners.ended.size).toBe(0);
    expect(trackListeners.publicationEnded.size).toBe(0);
  });

  it("listet Geräte im Menü und wechselt per switchActiveDevice", async () => {
    renderControls();

    fireEvent.click(screen.getByRole("button", { name: "Audio- und Video-Geräte wählen" }));

    const menu = await screen.findByTestId("call-controls-device-menu");
    expect(within(menu).getByText("Studio Mic")).toBeTruthy();
    expect(within(menu).getByText("FaceCam")).toBeTruthy();
    expect(within(menu).getByText("Headphones")).toBeTruthy();
    expect(within(menu).queryByText("mic-1")).toBeNull();

    fireEvent.click(within(menu).getByRole("menuitemradio", { name: "FaceCam" }));

    await waitFor(() => {
      expect(roomMock.switchActiveDevice).toHaveBeenCalledWith("videoinput", "cam-1", true);
    });
  });

  it("deaktiviert Lautsprecherwahl wenn der Browser sie nicht unterstützt", async () => {
    supportsAudioOutputSelectionMock.mockReturnValue(false);
    renderControls();

    fireEvent.click(screen.getByRole("button", { name: "Audio- und Video-Geräte wählen" }));

    const menu = await screen.findByTestId("call-controls-device-menu");
    const speakerItem = within(menu).getByText("Lautsprecherwahl wird in diesem Browser nicht unterstützt.");
    expect(speakerItem.closest("[data-disabled]") ?? speakerItem.getAttribute("aria-disabled")).toBeTruthy();
  });

  it("deaktiviert Screen-Share wenn supportsScreenSharing false ist", () => {
    supportsScreenSharingMock.mockReturnValue(false);
    renderControls();

    const button = screen.getByRole("button", {
      name: "Bildschirmfreigabe wird in diesem Browser nicht unterstützt.",
    });
    expect(button.hasAttribute("disabled")).toBe(true);
  });

  it("blockiert parallele Gerätewechsel", async () => {
    let resolveSwitch: (() => void) | undefined;
    vi.mocked(roomMock.switchActiveDevice).mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          resolveSwitch = () => resolve(true);
        }),
    );

    renderControls();
    fireEvent.click(screen.getByRole("button", { name: "Audio- und Video-Geräte wählen" }));
    const menu = await screen.findByTestId("call-controls-device-menu");

    fireEvent.click(within(menu).getByRole("menuitemradio", { name: "Studio Mic" }));
    fireEvent.click(within(menu).getByRole("menuitemradio", { name: "FaceCam" }));

    expect(roomMock.switchActiveDevice).toHaveBeenCalledTimes(1);

    resolveSwitch?.();
    await waitFor(() => {
      expect(roomMock.switchActiveDevice).toHaveBeenCalledTimes(1);
    });
  });

  it("meldet Geräte-Wechsel-Fehler per Toast", async () => {
    vi.mocked(roomMock.switchActiveDevice).mockRejectedValueOnce(
      new DOMException("missing", "NotFoundError"),
    );

    renderControls();
    fireEvent.click(screen.getByRole("button", { name: "Audio- und Video-Geräte wählen" }));

    const menu = await screen.findByTestId("call-controls-device-menu");
    fireEvent.click(within(menu).getByRole("menuitemradio", { name: "Studio Mic" }));

    await waitFor(() => {
      expect(appToast.error).toHaveBeenCalledWith(
        translateCallControls((key) => key, CALL_CONTROLS_I18N.failures.deviceRemoved),
      );
    });
  });

  it("ruft Chat öffnen und Verlassen auf", () => {
    const onOpenChat = vi.fn();
    const onLeave = vi.fn();

    renderControls({ onOpenChat, onLeave, currentUserId: "user-callee" });

    fireEvent.click(screen.getByTestId("call-controls-open-chat"));
    fireEvent.click(screen.getByTestId("call-controls-leave"));

    expect(onOpenChat).toHaveBeenCalledTimes(1);
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it("zeigt Für-alle-beenden nur für den Initiator mit Bestätigung", async () => {
    const onEndForAll = vi.fn();
    const { rerender } = render(
      <I18nProvider locale="de" messages={de}>
        <CallControlsBar
          call={sampleCall()}
          currentUserId="user-callee"
          onOpenChat={vi.fn()}
          onLeave={vi.fn()}
          onEndForAll={onEndForAll}
        />
      </I18nProvider>,
    );

    expect(screen.queryByRole("button", { name: "Für alle beenden" })).toBeNull();

    rerender(
      <I18nProvider locale="de" messages={de}>
        <CallControlsBar
          call={sampleCall()}
          currentUserId="user-caller"
          onOpenChat={vi.fn()}
          onLeave={vi.fn()}
          onEndForAll={onEndForAll}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Für alle beenden" }));
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(onEndForAll).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Für alle beenden" }));
    const confirmButtons = screen.getAllByRole("button", { name: "Für alle beenden" });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => {
      expect(onEndForAll).toHaveBeenCalledTimes(1);
    });
  });

  it("setzt busy nach rejected End-for-all zurück ohne unhandled rejection", async () => {
    const rejections: unknown[] = [];
    const onUnhandled = (event: PromiseRejectionEvent) => {
      rejections.push(event.reason);
    };
    window.addEventListener("unhandledrejection", onUnhandled);

    const onEndForAll = vi.fn(() => Promise.reject(new Error("end failed")));
    renderControls({ onEndForAll, currentUserId: "user-caller" });

    fireEvent.click(screen.getByRole("button", { name: "Für alle beenden" }));
    const confirmButtons = screen.getAllByRole("button", { name: "Für alle beenden" });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => {
      expect(onEndForAll).toHaveBeenCalledTimes(1);
    });
    expect(rejections).toHaveLength(0);

    window.removeEventListener("unhandledrejection", onUnhandled);
  });

  it("verhindert Doppelklicks während async Leave", async () => {
    let resolveLeave: (() => void) | undefined;
    const onLeave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveLeave = resolve;
        }),
    );

    renderControls({ onLeave, currentUserId: "user-callee" });

    const leaveButton = screen.getByTestId("call-controls-leave");
    fireEvent.click(leaveButton);
    fireEvent.click(leaveButton);

    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(leaveButton.hasAttribute("disabled")).toBe(true);

    resolveLeave?.();
    await waitFor(() => {
      expect(leaveButton.hasAttribute("disabled")).toBe(false);
    });
  });

  it("zeigt keinen Verbindungsstatus", () => {
    renderControls();
    expect(screen.queryByText(de.dashboard.internalChat.call.connection.connected)).toBeNull();
    expect(screen.queryByText(de.dashboard.internalChat.call.connection.connecting)).toBeNull();
  });
});
