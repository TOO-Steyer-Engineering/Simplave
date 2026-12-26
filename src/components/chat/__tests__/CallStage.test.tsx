/** @vitest-environment jsdom */

import { render, screen, within } from "@testing-library/react";
import { Track, type Participant } from "livekit-client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { gridLayoutForCount } from "@/lib/chat/call-stage-layout";
import type { ChatCall } from "@/lib/chat/chat-call-types";
import {
  buildCallStageTiles,
  CallStage,
  selectDominantScreenShare,
} from "../CallStage";

const { useParticipantsMock, useTracksMock, videoTrackProps } = vi.hoisted(() => ({
  useParticipantsMock: vi.fn<() => Participant[]>(),
  useTracksMock: vi.fn(),
  videoTrackProps: [] as Array<Record<string, unknown>>,
}));

vi.mock("@livekit/components-react", () => ({
  useParticipants: () => useParticipantsMock(),
  useTracks: (...args: unknown[]) => useTracksMock(...args),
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

function mockParticipant(
  identity: string,
  options: {
    isLocal?: boolean;
    isSpeaking?: boolean;
    microphoneEnabled?: boolean;
    cameraEnabled?: boolean;
    name?: string;
  } = {},
): Participant {
  return {
    identity,
    name: options.name ?? `${identity}-lk`,
    isLocal: options.isLocal ?? false,
    isSpeaking: options.isSpeaking ?? false,
    isMicrophoneEnabled: options.microphoneEnabled ?? true,
    isCameraEnabled: options.cameraEnabled ?? true,
  } as Participant;
}

function mockTrackRef(
  identity: string,
  options: {
    source?: Track.Source;
    subscribed?: boolean;
    muted?: boolean;
  } = {},
) {
  const participant = mockParticipant(identity);
  return {
    participant,
    source: options.source ?? Track.Source.Camera,
    publication: {
      isSubscribed: options.subscribed ?? true,
      isMuted: options.muted ?? false,
    },
  };
}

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
    participants: [
      {
        userId: "user-1",
        displayName: "Anna Alpha",
        state: "joined",
        invitedAt: "2026-09-09T10:00:00.000Z",
        joinedAt: "2026-09-09T10:00:30.000Z",
        leftAt: null,
        lastSeenAt: "2026-09-09T10:00:30.000Z",
      },
      {
        userId: "user-2",
        displayName: "Bert Beta",
        state: "joined",
        invitedAt: "2026-09-09T10:00:00.000Z",
        joinedAt: "2026-09-09T10:00:30.000Z",
        leftAt: null,
        lastSeenAt: "2026-09-09T10:00:30.000Z",
      },
    ],
    ...overrides,
  };
}

function renderStage(call: ChatCall = sampleCall()) {
  const onOpenChat = vi.fn();
  return render(
    <I18nProvider locale="de" messages={de}>
      <CallStage call={call} onOpenChat={onOpenChat} />
    </I18nProvider>,
  );
}

describe("buildCallStageTiles", () => {
  it("löst Namen aus call.participants auf und fällt auf LiveKit-Namen zurück", () => {
    const participants = [
      mockParticipant("user-1", { isSpeaking: true }),
      mockParticipant("user-3", { name: "LiveKit Name" }),
    ];
    const tracks = [
      mockTrackRef("user-1", { source: Track.Source.Camera }),
      mockTrackRef("user-3", { source: Track.Source.Camera }),
    ];

    const tiles = buildCallStageTiles(participants, tracks, sampleCall(), "user-2");

    expect(tiles.find((tile) => tile.participantIdentity === "user-1")?.displayName).toBe(
      "Anna Alpha",
    );
    expect(tiles.find((tile) => tile.participantIdentity === "user-3")?.displayName).toBe(
      "LiveKit Name",
    );
  });

  it("übernimmt cameraEnabled aus participant.isCameraEnabled", () => {
    const tiles = buildCallStageTiles(
      [mockParticipant("user-1", { cameraEnabled: false })],
      [mockTrackRef("user-1", { source: Track.Source.Camera })],
      sampleCall(),
      "user-local",
    );

    expect(tiles[0]?.cameraEnabled).toBe(false);
  });

  it("sortiert sprechende Remote-Teilnehmer vor stillen und lokale zuletzt", () => {
    const participants = [
      mockParticipant("local", { isLocal: true, isSpeaking: true }),
      mockParticipant("silent", { isSpeaking: false }),
      mockParticipant("speaker", { isSpeaking: true }),
    ];

    const tiles = buildCallStageTiles(participants, [], sampleCall(), "local");
    expect(tiles.map((tile) => tile.participantIdentity)).toEqual(["speaker", "silent", "local"]);
  });
});

describe("selectDominantScreenShare", () => {
  it("wählt den ersten renderbaren Share deterministisch nach Identity", () => {
    const tiles = buildCallStageTiles(
      [mockParticipant("user-b"), mockParticipant("user-a")],
      [
        mockTrackRef("user-b", { source: Track.Source.ScreenShare }),
        mockTrackRef("user-a", { source: Track.Source.ScreenShare }),
      ],
      sampleCall(),
      "user-local",
    );

    const dominant = selectDominantScreenShare(tiles);
    expect(dominant?.tile.participantIdentity).toBe("user-a");
  });
});

describe("CallStage", () => {
  beforeEach(() => {
    videoTrackProps.length = 0;
    useTracksMock.mockReturnValue([]);
  });

  it("rendert Stage-Region mit Grid-Layoutvertrag für einen Teilnehmer", () => {
    useParticipantsMock.mockReturnValue([mockParticipant("user-1", { isLocal: true })]);

    renderStage();

    const stage = screen.getByTestId("call-stage");
    expect(stage.tagName).toBe("SECTION");
    expect(stage.getAttribute("data-layout")).toBe("grid");
    expect(stage.className).toContain("min-h-0");

    const grid = screen.getByTestId("call-stage-grid");
    const layout = gridLayoutForCount(1);
    expect(grid.getAttribute("data-columns")).toBe(String(layout.columns));
    expect(grid.getAttribute("data-rows")).toBe(String(layout.rows));
    expect(grid.className).toContain("grid");
    expect(grid.className).toContain("overflow-hidden");
    expect((grid as HTMLElement).style.getPropertyValue("--call-stage-columns")).toBe("1");
    expect((grid as HTMLElement).style.getPropertyValue("--call-stage-rows")).toBe("1");
    expect((grid as HTMLElement).style.gridTemplateColumns).toContain("var(--call-stage-columns)");
    expect(screen.getAllByTestId("call-participant-tile-user-1")).toHaveLength(1);
  });

  it("rendert ein 2x2 Grid für vier Teilnehmer", () => {
    useParticipantsMock.mockReturnValue([
      mockParticipant("user-1"),
      mockParticipant("user-2"),
      mockParticipant("user-3"),
      mockParticipant("user-4"),
    ]);

    renderStage();

    const grid = screen.getByTestId("call-stage-grid");
    expect(grid.getAttribute("data-columns")).toBe("2");
    expect(grid.getAttribute("data-rows")).toBe("2");
    expect(screen.getAllByRole("article")).toHaveLength(4);
  });

  it("begrenzt die Stage auf 16 Tiles mit 4x4 Grid-Custom-Properties", () => {
    useParticipantsMock.mockReturnValue(
      Array.from({ length: 20 }, (_, index) => mockParticipant(`user-${index + 1}`)),
    );

    renderStage();

    expect(screen.getAllByRole("article")).toHaveLength(16);
    const grid = screen.getByTestId("call-stage-grid");
    expect(grid.getAttribute("data-columns")).toBe("4");
    expect(grid.getAttribute("data-rows")).toBe("4");
    expect((grid as HTMLElement).style.getPropertyValue("--call-stage-columns")).toBe("4");
    expect((grid as HTMLElement).style.getPropertyValue("--call-stage-rows")).toBe("4");
  });

  it("zeigt Audio-only Teilnehmer mit Avatar ohne VideoTrack", () => {
    useParticipantsMock.mockReturnValue([
      mockParticipant("user-1", { cameraEnabled: false }),
    ]);
    useTracksMock.mockReturnValue([]);

    renderStage();

    expect(screen.getByText("Anna Alpha")).toBeTruthy();
    expect(screen.getByText("AA")).toBeTruthy();
    expect(screen.queryByTestId("call-participant-video-user-1")).toBeNull();
  });

  it("nutzt Screen-Share-Layout mit dominanter Hauptfläche und touch-sicherer Rail", () => {
    useParticipantsMock.mockReturnValue([
      mockParticipant("user-1"),
      mockParticipant("user-2"),
    ]);
    useTracksMock.mockReturnValue([
      mockTrackRef("user-1", { source: Track.Source.Camera }),
      mockTrackRef("user-2", { source: Track.Source.ScreenShare }),
      mockTrackRef("user-1", { source: Track.Source.ScreenShare, muted: true }),
    ]);

    renderStage();

    const stage = screen.getByTestId("call-stage");
    expect(stage.getAttribute("data-layout")).toBe("screen-share");

    const shareLayout = screen.getByTestId("call-stage-share-layout");
    expect(shareLayout.className).toContain("md:flex-row");

    const dominant = screen.getByTestId("call-stage-dominant-screen-share");
    expect(dominant.getAttribute("data-track-source")).toBe(Track.Source.ScreenShare);
    expect(dominant.getAttribute("data-participant-identity")).toBe("user-2");

    const rail = screen.getByTestId("call-stage-participant-rail");
    expect(rail.className).toContain("overflow-x-auto");
    expect(rail.className).toContain("touch-pan-x");
    expect(rail.className).toContain("md:overflow-y-auto");
    expect(rail.className).toContain("md:touch-pan-y");
    expect(within(rail).getAllByRole("article")).toHaveLength(2);
    expect(within(rail).queryByTestId("call-participant-video-user-2")).toBeNull();
    expect(screen.queryByTestId("call-stage-grid")).toBeNull();
    expect(stage.querySelectorAll('[aria-live]')).toHaveLength(0);
  });

  it("rendert Share in Main und Kamera des Sharers in der Rail ohne doppeltes Share", () => {
    useParticipantsMock.mockReturnValue([
      mockParticipant("user-1"),
      mockParticipant("user-2"),
    ]);
    useTracksMock.mockReturnValue([
      mockTrackRef("user-1", { source: Track.Source.Camera }),
      mockTrackRef("user-2", { source: Track.Source.Camera }),
      mockTrackRef("user-2", { source: Track.Source.ScreenShare }),
    ]);

    renderStage();

    const dominant = screen.getByTestId("call-stage-dominant-screen-share");
    expect(dominant.getAttribute("data-track-source")).toBe(Track.Source.ScreenShare);
    expect(dominant.getAttribute("data-participant-identity")).toBe("user-2");

    const shareVideos = videoTrackProps.filter(
      (props) =>
        (props.trackRef as { source?: Track.Source })?.source === Track.Source.ScreenShare,
    );
    expect(shareVideos).toHaveLength(1);

    const rail = screen.getByTestId("call-stage-participant-rail");
    const sharerCamera = within(rail).getByTestId("call-participant-video-user-2");
    expect(sharerCamera.getAttribute("data-track-source")).toBe(Track.Source.Camera);
    expect(sharerCamera.getAttribute("data-participant-identity")).toBe("user-2");
    expect(within(rail).queryByTestId("call-stage-dominant-screen-share")).toBeNull();
  });

  it("ruft useTracks mit Kamera und ScreenShare auf", () => {
    useParticipantsMock.mockReturnValue([mockParticipant("user-1")]);

    renderStage();

    expect(useTracksMock).toHaveBeenCalledWith(
      [Track.Source.Camera, Track.Source.ScreenShare],
      { onlySubscribed: false },
    );
  });
});
