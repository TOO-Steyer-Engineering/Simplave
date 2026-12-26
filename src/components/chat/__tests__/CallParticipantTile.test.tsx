/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { Track } from "livekit-client";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { CallStageTile } from "../CallStage";
import { CallParticipantTile } from "../CallParticipantTile";

const videoTrackProps: Array<Record<string, unknown>> = [];

vi.mock("@livekit/components-react", () => ({
  VideoTrack: (props: Record<string, unknown>) => {
    videoTrackProps.push(props);
    const trackRef = props.trackRef as {
      source?: Track.Source;
      participant?: { identity?: string };
    };
    return (
      <video
        data-testid={props["data-testid"] as string}
        data-track-source={trackRef?.source}
        data-participant-identity={trackRef?.participant?.identity}
      />
    );
  },
}));

function mockTrackRef(
  identity: string,
  options: {
    source?: Track.Source;
    subscribed?: boolean;
    muted?: boolean;
  } = {},
) {
  return {
    participant: { identity, name: `${identity}-lk-name` },
    source: options.source ?? Track.Source.Camera,
    publication: {
      isSubscribed: options.subscribed ?? true,
      isMuted: options.muted ?? false,
    },
  };
}

function sampleTile(overrides: Partial<CallStageTile> = {}): CallStageTile {
  return {
    participantIdentity: "user-1",
    displayName: "Max Mustermann",
    isLocal: false,
    isSpeaking: false,
    microphoneEnabled: true,
    cameraEnabled: true,
    cameraTrackRef: null,
    screenShareTrackRef: null,
    ...overrides,
  };
}

function renderTile(
  tile: CallStageTile,
  options: { variant?: "grid" | "rail"; showScreenShare?: boolean } = {},
) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <CallParticipantTile tile={tile} {...options} />
    </I18nProvider>,
  );
}

function tileElement(identity: string) {
  return screen.getByTestId(`call-participant-tile-${identity}`);
}

describe("CallParticipantTile", () => {
  it("zeigt Namen und Avatar-Fallback", () => {
    renderTile(sampleTile());

    expect(screen.getByText("Max Mustermann")).toBeTruthy();
    expect(screen.getByText("MM")).toBeTruthy();
  });

  it("rendert VideoTrack nur bei subscribed und unmuted Kamera", () => {
    videoTrackProps.length = 0;

    renderTile(
      sampleTile({
        cameraTrackRef: mockTrackRef("user-1", {
          source: Track.Source.Camera,
          subscribed: true,
          muted: false,
        }),
      }),
    );

    expect(screen.getByTestId("call-participant-video-user-1")).toBeTruthy();
    expect(videoTrackProps[0]?.trackRef).toMatchObject({ source: Track.Source.Camera });
  });

  it("rendert kein Video bei muted oder unsubscribed Kamera", () => {
    renderTile(
      sampleTile({
        cameraTrackRef: mockTrackRef("user-1", { muted: true }),
      }),
    );
    expect(screen.queryByTestId("call-participant-video-user-1")).toBeNull();

    renderTile(
      sampleTile({
        participantIdentity: "user-2",
        cameraTrackRef: mockTrackRef("user-2", { subscribed: false }),
      }),
    );
    expect(screen.queryByTestId("call-participant-video-user-2")).toBeNull();
  });

  it("nutzt cameraEnabled für Badge und data-camera-enabled, nicht Track-Präsenz", () => {
    renderTile(
      sampleTile({
        cameraEnabled: true,
        cameraTrackRef: mockTrackRef("user-1", { subscribed: false }),
      }),
    );

    expect(tileElement("user-1").getAttribute("data-camera-enabled")).toBe("true");
    expect(screen.queryByLabelText("Kamera aus")).toBeNull();
    expect(screen.queryByTestId("call-participant-video-user-1")).toBeNull();

    renderTile(
      sampleTile({
        participantIdentity: "user-2",
        cameraEnabled: false,
        cameraTrackRef: mockTrackRef("user-2", { subscribed: true, muted: false }),
      }),
    );

    expect(tileElement("user-2").getAttribute("data-camera-enabled")).toBe("false");
    expect(screen.getByLabelText("Kamera aus")).toBeTruthy();
    expect(screen.queryByTestId("call-participant-video-user-2")).toBeNull();
  });

  it("markiert lokale, stumme und sprechende Teilnehmer im aria-label", () => {
    renderTile(
      sampleTile({
        isLocal: true,
        isSpeaking: true,
        microphoneEnabled: false,
      }),
    );

    const tile = tileElement("user-1");
    expect(tile.getAttribute("data-local")).toBe("true");
    expect(tile.getAttribute("data-speaking")).toBe("true");
    expect(tile.getAttribute("data-microphone-enabled")).toBe("false");
    expect(tile.getAttribute("aria-label")).toContain("Max Mustermann");
    expect(tile.getAttribute("aria-label")).toContain("Spricht");
    expect(tile.getAttribute("aria-label")).toContain("Mikrofon stumm");
    expect(tile.getAttribute("aria-label")).toContain("Du");
    expect(screen.getByText("Du")).toBeTruthy();
    expect(tile.className).toContain("ring-primary/40");
    expect(tile.querySelector('[aria-live]')).toBeNull();
  });

  it("zeigt Screen-Share-Label nur wenn showScreenShare aktiv ist", () => {
    renderTile(
      sampleTile({
        screenShareTrackRef: mockTrackRef("user-1", { source: Track.Source.ScreenShare }),
      }),
      { showScreenShare: false },
    );
    expect(screen.queryByText("Bildschirm")).toBeNull();

    renderTile(
      sampleTile({
        screenShareTrackRef: mockTrackRef("user-1", { source: Track.Source.ScreenShare }),
      }),
      { showScreenShare: true },
    );
    expect(screen.getByText("Bildschirm")).toBeTruthy();
  });
});
