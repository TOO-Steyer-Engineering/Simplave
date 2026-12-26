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

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CallStartDialog } from "../CallStartDialog";
import {
  createMockStream,
  createMockTrack,
  defaultMockDevices,
  mockCallStartT,
  type MockMediaStream,
  type MockMediaTrack,
} from "./call-start-test-helpers";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => mockCallStartT,
}));

type MediaHarness = {
  getUserMedia: ReturnType<typeof vi.fn>;
  enumerateDevices: ReturnType<typeof vi.fn>;
  addDeviceChangeListener: (listener: () => void) => void;
  emitDeviceChange: () => void;
  setDevices: (devices: ReturnType<typeof defaultMockDevices>) => void;
};

function installMediaHarness(options?: {
  getUserMediaImpl?: (constraints: MediaStreamConstraints) => Promise<MockMediaStream>;
}): MediaHarness {
  const deviceChangeListeners = new Set<() => void>();
  let devices = defaultMockDevices();

  const getUserMedia = vi.fn(async (constraints: MediaStreamConstraints) => {
    if (options?.getUserMediaImpl) {
      return options.getUserMediaImpl(constraints);
    }

    const tracks: MockMediaTrack[] = [createMockTrack("audio", "mic-1")];
    if (constraints.video) {
      tracks.push(createMockTrack("video", "cam-1"));
    }
    return createMockStream(tracks);
  });

  const enumerateDevices = vi.fn(async () => devices);

  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia,
      enumerateDevices,
      addEventListener: (event: string, listener: () => void) => {
        if (event === "devicechange") {
          deviceChangeListeners.add(listener);
        }
      },
      removeEventListener: (event: string, listener: () => void) => {
        if (event === "devicechange") {
          deviceChangeListeners.delete(listener);
        }
      },
    },
  });

  const api = {
    getUserMedia,
    enumerateDevices,
    addDeviceChangeListener: (listener: () => void) => {
      deviceChangeListeners.add(listener);
    },
    emitDeviceChange: () => {
      for (const listener of deviceChangeListeners) {
        listener();
      }
    },
    setDevices(next: ReturnType<typeof defaultMockDevices>) {
      devices = next;
    },
  };

  return api;
}

let harness: MediaHarness;

function renderDialog(
  props: Partial<{
    open: boolean;
    roomName: string;
    memberCount: number;
    initialMode: "audio" | "video";
    pending: boolean;
    onOpenChange: (open: boolean) => void;
    onStart: (selection: {
      mediaMode: "audio" | "video";
      microphoneDeviceId: string | null;
      cameraDeviceId: string | null;
    }) => void;
  }> = {},
) {
  const onOpenChange = props.onOpenChange ?? vi.fn();
  const onStart = props.onStart ?? vi.fn();

  return {
    onOpenChange,
    onStart,
    ...render(
      <CallStartDialog
        open={props.open ?? true}
        roomName={props.roomName ?? "Projekt Nordbau"}
        memberCount={props.memberCount ?? 4}
        initialMode={props.initialMode ?? "audio"}
        pending={props.pending}
        onOpenChange={onOpenChange}
        onStart={onStart}
      />,
    ),
  };
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
  harness = installMediaHarness();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CallStartDialog", () => {
  it("zeigt Raumname und Mitgliederzahl", async () => {
    renderDialog({ roomName: "Team Alpha", memberCount: 7 });

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Team Alpha")).toBeTruthy();
    expect(screen.getByText("7 Mitglieder werden eingeladen")).toBeTruthy();
  });

  it("startet im Audio-Modus ohne Kameravorschau", async () => {
    renderDialog({ initialMode: "audio" });

    await waitFor(() => {
      expect(harness.getUserMedia).toHaveBeenCalled();
    });

    const video = screen.queryByTestId("call-start-preview-video");
    expect(video).toBeNull();
    expect(harness.getUserMedia.mock.calls.at(-1)?.[0]).toEqual({
      audio: true,
      video: false,
    });
  });

  it("zeigt im Video-Modus eine lokale Vorschau", async () => {
    renderDialog({ initialMode: "video" });

    await waitFor(() => {
      const video = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
      expect(video.srcObject).toBeTruthy();
    });

    const video = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
    const stream = video.srcObject as MockMediaStream;
    expect(stream.getVideoTracks().length).toBeGreaterThan(0);
    expect(harness.getUserMedia.mock.calls.at(-1)?.[0]).toEqual({
      audio: true,
      video: true,
    });
  });

  it("zeigt beim Laden einen Spinner statt Kamera-nicht-verfügbar", async () => {
    let resolveMedia: ((stream: MockMediaStream) => void) | undefined;
    harness = installMediaHarness({
      getUserMediaImpl: async (constraints) =>
        new Promise<MockMediaStream>((resolve) => {
          resolveMedia = resolve;
        }),
    });

    renderDialog({ initialMode: "video" });

    expect(screen.getByTestId("call-start-preview-loading")).toBeTruthy();
    expect(screen.getByText("Kameravorschau wird geladen …")).toBeTruthy();
    expect(screen.queryByTestId("call-start-preview-unavailable")).toBeNull();

    resolveMedia?.(
      createMockStream([createMockTrack("audio", "mic-1"), createMockTrack("video", "cam-1")]),
    );

    await waitFor(() => {
      expect(screen.queryByTestId("call-start-preview-loading")).toBeNull();
    });
    expect(screen.queryByTestId("call-start-preview-unavailable")).toBeNull();
  });

  it("startet mit den erkannten Geräte-IDs aus Vorschau und Enumeration", async () => {
    const onStart = vi.fn();
    renderDialog({ initialMode: "video", onStart });

    await waitFor(() => {
      expect(
        (screen.getByRole("button", { name: "Anruf starten" }) as HTMLButtonElement).disabled,
      ).toBe(false);
    });

    fireEvent.click(screen.getByRole("button", { name: "Anruf starten" }));

    expect(onStart).toHaveBeenCalledWith({
      mediaMode: "video",
      microphoneDeviceId: "mic-1",
      cameraDeviceId: "cam-1",
    });
  });

  it("bezieht die Vorschau nach Moduswechsel neu ein", async () => {
    renderDialog({ initialMode: "audio" });

    await waitFor(() => {
      expect(harness.getUserMedia).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole("button", { name: "Video" }));

    await waitFor(() => {
      expect(harness.getUserMedia.mock.calls.length).toBeGreaterThan(1);
    });

    expect(harness.getUserMedia.mock.calls.at(-1)?.[0]).toEqual({
      audio: { deviceId: { exact: "mic-1" } },
      video: true,
    });

    await waitFor(() => {
      const video = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
      expect(video.srcObject).toBeTruthy();
    });

    const video = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
    expect((video.srcObject as MockMediaStream).getVideoTracks().length).toBeGreaterThan(0);
  });

  it("bricht per Abbrechen ab", async () => {
    const onOpenChange = vi.fn();
    renderDialog({ onOpenChange });

    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("sperrt Start, Modus und Geräte während pending, lässt aber sicheres Schließen zu", async () => {
    const onOpenChange = vi.fn();
    renderDialog({ initialMode: "video", pending: true, onOpenChange });

    const dialog = screen.getByTestId("call-start-dialog");
    expect(dialog.getAttribute("aria-busy")).toBe("true");
    expect((screen.getByRole("button", { name: "Nur Audio" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((screen.getByRole("button", { name: "Video" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((screen.getByTestId("call-start-submit") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Anruf wird gestartet …")).toBeTruthy();

    await waitFor(() => {
      expect((screen.getByRole("combobox", { name: "Mikrofon" }) as HTMLButtonElement).disabled).toBe(
        true,
      );
      expect((screen.getByRole("combobox", { name: "Kamera" }) as HTMLButtonElement).disabled).toBe(
        true,
      );
    });

    const cancel = screen.getByTestId("call-start-cancel") as HTMLButtonElement;
    expect(cancel.disabled).toBe(false);
    fireEvent.click(cancel);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("blockiert Start bei Mikrofonfehler und zeigt eine Alert-Meldung", async () => {
    harness = installMediaHarness({
      getUserMediaImpl: async () => {
        throw new DOMException("Permission denied", "NotAllowedError");
      },
    });

    const onStart = vi.fn();
    renderDialog({ onStart });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });

    expect(screen.getByRole("alert").textContent).toContain(
      "Mikrofon konnte nicht aktiviert werden.",
    );
    expect((screen.getByRole("button", { name: "Anruf starten" }) as HTMLButtonElement).disabled).toBe(
      true,
    );

    fireEvent.click(screen.getByRole("button", { name: "Anruf starten" }));
    expect(onStart).not.toHaveBeenCalled();
  });

  it("zeigt Kamera-nicht-verfügbar erst nach abgeschlossenem Acquire ohne Video", async () => {
    harness = installMediaHarness({
      getUserMediaImpl: async (constraints) => {
        if (constraints.video) {
          throw new DOMException("Permission denied", "NotAllowedError");
        }
        return createMockStream([createMockTrack("audio", "mic-1")]);
      },
    });

    renderDialog({ initialMode: "video" });

    expect(screen.getByTestId("call-start-preview-loading")).toBeTruthy();
    expect(screen.queryByTestId("call-start-preview-unavailable")).toBeNull();

    await waitFor(() => {
      expect(screen.getByTestId("call-start-preview-unavailable")).toBeTruthy();
    });

    expect(screen.getByText("Kamera konnte nicht aktiviert werden.")).toBeTruthy();
    expect(screen.queryByTestId("call-start-preview-loading")).toBeNull();
  });

  it("lässt Video-Start ohne Kamera zu, wenn die Kamera fehlt oder verweigert wurde", async () => {
    harness = installMediaHarness({
      getUserMediaImpl: async (constraints) => {
        if (constraints.video) {
          throw new DOMException("Permission denied", "NotAllowedError");
        }
        return createMockStream([createMockTrack("audio", "mic-1")]);
      },
    });

    const onStart = vi.fn();
    renderDialog({ initialMode: "video", onStart });

    await waitFor(() => {
      expect(screen.getByTestId("call-start-preview-unavailable")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Anruf starten" }));

    expect(onStart).toHaveBeenCalledWith({
      mediaMode: "video",
      microphoneDeviceId: "mic-1",
      cameraDeviceId: null,
    });
  });

  it("stoppt Tracks und entfernt srcObject beim Schließen über onOpenChange", async () => {
    const stopped: MockMediaTrack[] = [];
    harness = installMediaHarness({
      getUserMediaImpl: async (constraints) => {
        const tracks = [createMockTrack("audio", "mic-1")];
        if (constraints.video) {
          tracks.push(createMockTrack("video", "cam-1"));
        }
        for (const track of tracks) {
          track.stop = vi.fn(() => {
            stopped.push(track);
          });
        }
        return createMockStream(tracks);
      },
    });

    const onOpenChange = vi.fn();
    renderDialog({ initialMode: "video", onOpenChange });

    await waitFor(() => {
      const video = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
      expect(video.srcObject).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    const video = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
    expect(video.srcObject).toBeNull();
    expect(stopped.length).toBeGreaterThan(0);
  });

  it("stoppt Tracks beim Schließen, bei Moduswechsel und beim Unmount", async () => {
    const stopped: MockMediaTrack[] = [];
    harness = installMediaHarness({
      getUserMediaImpl: async (constraints) => {
        const tracks = [createMockTrack("audio", "mic-1")];
        if (constraints.video) {
          tracks.push(createMockTrack("video", "cam-1"));
        }
        for (const track of tracks) {
          track.stop = vi.fn(() => {
            stopped.push(track);
          });
        }
        return createMockStream(tracks);
      },
    });

    const onOpenChange = vi.fn();
    const view = renderDialog({ initialMode: "audio", onOpenChange });

    await waitFor(() => {
      expect(harness.getUserMedia).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole("button", { name: "Video" }));

    await waitFor(() => {
      expect(stopped.length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    view.unmount();
    expect(stopped.length).toBeGreaterThan(1);
  });

  it("stoppt spät aufgelöste Streams nach dem Schließen", async () => {
    const lateTrack = createMockTrack("audio", "mic-late");
    let resolveLate: ((stream: MockMediaStream) => void) | undefined;

    harness = installMediaHarness({
      getUserMediaImpl: async () =>
        new Promise<MockMediaStream>((resolve) => {
          resolveLate = resolve;
        }),
    });

    const onOpenChange = vi.fn();
    const view = renderDialog({ onOpenChange });

    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    resolveLate?.(createMockStream([lateTrack]));
    await waitFor(() => {
      expect(lateTrack.stop).toHaveBeenCalled();
    });

    view.unmount();
  });

  it("aktualisiert die Geräteliste bei devicechange und verwirft entfernte Auswahl", async () => {
    renderDialog({ initialMode: "video" });

    await waitFor(() => {
      expect(screen.getByRole("combobox", { name: "Kamera" })).toBeTruthy();
    });

    harness.setDevices([
      {
        deviceId: "mic-1",
        kind: "audioinput",
        label: "Built-in Microphone",
        groupId: "g1",
      },
      {
        deviceId: "cam-1",
        kind: "videoinput",
        label: "Built-in Camera",
        groupId: "g2",
      },
    ]);

    harness.emitDeviceChange();

    await waitFor(() => {
      expect(screen.queryByRole("option", { name: "Kamera 2" })).toBeNull();
    });
  });
});
