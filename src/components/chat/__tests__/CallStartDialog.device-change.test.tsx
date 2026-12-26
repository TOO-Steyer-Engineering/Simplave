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

vi.mock("../CallDeviceSelector", () => ({
  CallDeviceSelector: ({
    onMicrophoneChange,
    onCameraChange,
  }: {
    onMicrophoneChange(deviceId: string | null): void;
    onCameraChange(deviceId: string | null): void;
  }) => (
    <div data-testid="mock-call-device-selector">
      <button
        type="button"
        data-testid="mock-mic-change"
        onClick={() => onMicrophoneChange("mic-2")}
      >
        Mic 2
      </button>
      <button
        type="button"
        data-testid="mock-cam-change"
        onClick={() => onCameraChange("cam-2")}
      >
        Cam 2
      </button>
    </div>
  ),
}));

import { CallStartDialog } from "../CallStartDialog";

function installMediaHarness() {
  const streams: MockMediaStream[] = [];
  const stopped: MockMediaTrack[] = [];

  const getUserMedia = vi.fn(async (constraints: MediaStreamConstraints) => {
    const tracks = [createMockTrack("audio", "mic-1")];
    if (constraints.audio && typeof constraints.audio === "object") {
      const deviceId = constraints.audio.deviceId;
      if (deviceId && typeof deviceId === "object" && "exact" in deviceId) {
        tracks[0] = createMockTrack("audio", String(deviceId.exact));
      }
    }
    if (constraints.video) {
      let camId = "cam-1";
      if (typeof constraints.video === "object" && constraints.video.deviceId) {
        const deviceId = constraints.video.deviceId;
        if (typeof deviceId === "object" && "exact" in deviceId) {
          camId = String(deviceId.exact);
        }
      }
      tracks.push(createMockTrack("video", camId));
    }
    for (const track of tracks) {
      track.stop = vi.fn(() => {
        stopped.push(track);
      });
    }
    const stream = createMockStream(tracks);
    streams.push(stream);
    return stream;
  });

  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia,
      enumerateDevices: vi.fn(async () => defaultMockDevices()),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
  });

  return { getUserMedia, streams, stopped };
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
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CallStartDialog device change", () => {
  it("bezieht die Vorschau mit exact constraints neu ein und stoppt alte Tracks", async () => {
    const harness = installMediaHarness();

    render(
      <CallStartDialog
        open
        roomName="Projekt Nordbau"
        memberCount={4}
        initialMode="video"
        onOpenChange={vi.fn()}
        onStart={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(harness.getUserMedia).toHaveBeenCalledTimes(1);
    });

    let initialVideo!: HTMLVideoElement;
    let initialStream!: MockMediaStream;
    await waitFor(() => {
      initialVideo = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
      initialStream = initialVideo.srcObject as MockMediaStream;
      expect(initialStream).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId("mock-mic-change"));

    await waitFor(() => {
      expect(harness.getUserMedia).toHaveBeenCalledTimes(2);
    });

    expect(harness.getUserMedia.mock.calls.at(-1)?.[0]).toEqual({
      audio: { deviceId: { exact: "mic-2" } },
      video: { deviceId: { exact: "cam-1" } },
    });
    expect(harness.stopped.length).toBeGreaterThan(0);
    expect(initialStream.getTracks().every((track) => track.stop.mock.calls.length > 0)).toBe(
      true,
    );

    await waitFor(() => {
      const video = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
      expect(video.srcObject).toBe(harness.streams.at(-1));
    });

    fireEvent.click(screen.getByTestId("mock-cam-change"));

    await waitFor(() => {
      expect(harness.getUserMedia).toHaveBeenCalledTimes(3);
    });

    expect(harness.getUserMedia.mock.calls.at(-1)?.[0]).toEqual({
      audio: { deviceId: { exact: "mic-2" } },
      video: { deviceId: { exact: "cam-2" } },
    });

    await waitFor(() => {
      const video = screen.getByTestId("call-start-preview-video") as HTMLVideoElement;
      expect(video.srcObject).toBe(harness.streams.at(-1));
    });
  });
});
