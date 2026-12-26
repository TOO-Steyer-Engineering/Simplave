"use client";

import { useParticipants, useTracks, VideoTrack } from "@livekit/components-react";
import {
  isTrackReference,
  type TrackReference,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-core";
import { Track, type Participant } from "livekit-client";
import React from "react";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { gridLayoutForCount, sortTilesForDisplay } from "@/lib/chat/call-stage-layout";
import { CHAT_CALL_MAX_JOINED } from "@/lib/chat/chat-call-state";
import type { ChatCall } from "@/lib/chat/chat-call-types";

import { CallParticipantTile, isRenderableVideoTrack } from "./CallParticipantTile";

const CALL_STAGE_I18N = {
  stageAria: "dashboard.internalChat.call.stage.aria",
  screenShareAria: "dashboard.internalChat.call.stage.screenShareAria",
  screenShare: "dashboard.internalChat.call.stage.screenShare",
} as const;

const CALL_STAGE_FALLBACKS: Record<string, string> = {
  [CALL_STAGE_I18N.stageAria]: "Anruf-Teilnehmer",
  [CALL_STAGE_I18N.screenShare]: "Bildschirm",
  [CALL_STAGE_I18N.screenShareAria]: "Bildschirmfreigabe von {name}",
};

function translateCallStageLabel(
  t: (key: string, vars?: Record<string, string | number>) => string,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const translated = t(key, vars);
  if (translated !== key) {
    return translated;
  }

  const fallback = CALL_STAGE_FALLBACKS[key];
  if (!fallback) {
    return key;
  }

  if (!vars) {
    return fallback;
  }

  return Object.entries(vars).reduce(
    (result, [name, value]) => result.replaceAll(`{${name}}`, String(value)),
    fallback,
  );
}

export type CallStageTile = {
  participantIdentity: string;
  displayName: string;
  isLocal: boolean;
  isSpeaking: boolean;
  microphoneEnabled: boolean;
  cameraEnabled: boolean;
  cameraTrackRef: TrackReferenceOrPlaceholder | null;
  screenShareTrackRef: TrackReferenceOrPlaceholder | null;
};

export function resolveParticipantDisplayName(
  call: ChatCall,
  participant: Participant,
): string {
  const mapped = call.participants?.find((entry) => entry.userId === participant.identity);
  if (mapped?.displayName?.trim()) {
    return mapped.displayName.trim();
  }

  if (participant.name?.trim()) {
    return participant.name.trim();
  }

  return participant.identity;
}

export function findTrackRefForParticipant(
  trackReferences: TrackReference[],
  participant: Participant,
  source: Track.Source,
): TrackReference | null {
  return (
    trackReferences.find(
      (trackRef) =>
        trackRef.participant.identity === participant.identity && trackRef.source === source,
    ) ?? null
  );
}

export function buildCallStageTiles(
  roomParticipants: Participant[],
  trackReferences: TrackReference[],
  call: ChatCall,
  localIdentity: string,
): CallStageTile[] {
  const sortedParticipants = sortTilesForDisplay(
    roomParticipants.map((participant) => ({
      userId: participant.identity,
      isLocal: participant.identity === localIdentity,
      isScreenShare: false,
      isSpeaking: participant.isSpeaking,
      participant,
    })),
  )
    .slice(0, CHAT_CALL_MAX_JOINED)
    .map((entry) => entry.participant);

  return sortedParticipants.map((participant) => ({
    participantIdentity: participant.identity,
    displayName: resolveParticipantDisplayName(call, participant),
    isLocal: participant.identity === localIdentity,
    isSpeaking: participant.isSpeaking,
    microphoneEnabled: participant.isMicrophoneEnabled,
    cameraEnabled: participant.isCameraEnabled,
    cameraTrackRef: findTrackRefForParticipant(
      trackReferences,
      participant,
      Track.Source.Camera,
    ),
    screenShareTrackRef: findTrackRefForParticipant(
      trackReferences,
      participant,
      Track.Source.ScreenShare,
    ),
  }));
}

export function selectDominantScreenShare(
  tiles: CallStageTile[],
): { trackRef: TrackReference; tile: CallStageTile } | null {
  const candidates = sortTilesForDisplay(
    tiles
      .filter(
        (tile) =>
          tile.screenShareTrackRef != null && isRenderableVideoTrack(tile.screenShareTrackRef),
      )
      .map((tile) => ({
        ...tile,
        userId: tile.participantIdentity,
        isScreenShare: true,
      })),
  );

  const dominant = candidates[0];
  if (!dominant?.screenShareTrackRef || !isTrackReference(dominant.screenShareTrackRef)) {
    return null;
  }

  return {
    trackRef: dominant.screenShareTrackRef,
    tile: dominant,
  };
}

export function CallStage({
  call,
  onOpenChat: _onOpenChat,
}: {
  call: ChatCall;
  onOpenChat(): void;
}): React.ReactElement {
  const t = useT();
  const roomParticipants = useParticipants();
  const trackReferences = useTracks(
    [Track.Source.Camera, Track.Source.ScreenShare],
    { onlySubscribed: false },
  ) as TrackReference[];

  const localIdentity =
    roomParticipants.find((participant) => participant.isLocal)?.identity ??
    roomParticipants[0]?.identity ??
    "";

  const tiles = React.useMemo(
    () => buildCallStageTiles(roomParticipants, trackReferences, call, localIdentity),
    [roomParticipants, trackReferences, call, localIdentity],
  );

  const dominantScreenShare = React.useMemo(() => selectDominantScreenShare(tiles), [tiles]);
  const stageAria = translateCallStageLabel(t, CALL_STAGE_I18N.stageAria);

  if (dominantScreenShare) {
    const screenShareAria = translateCallStageLabel(t, CALL_STAGE_I18N.screenShareAria, {
      name: dominantScreenShare.tile.displayName,
    });
    const screenShareLabel = translateCallStageLabel(t, CALL_STAGE_I18N.screenShare);

    return (
      <section
        data-testid="call-stage"
        data-layout="screen-share"
        aria-label={stageAria}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div
          data-testid="call-stage-share-layout"
          className="flex min-h-0 flex-1 flex-col gap-2 md:flex-row"
        >
          <div
            data-testid="call-stage-share-main"
            aria-label={screenShareAria}
            className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-border bg-muted"
          >
            <VideoTrack
              trackRef={dominantScreenShare.trackRef}
              data-testid="call-stage-dominant-screen-share"
              className="h-full w-full object-contain"
            />
            <div className="pointer-events-none absolute left-2 top-2">
              <Badge variant="secondary">
                {dominantScreenShare.tile.displayName} · {screenShareLabel}
              </Badge>
            </div>
          </div>

          <div
            data-testid="call-stage-participant-rail"
            className="flex min-h-0 shrink-0 gap-2 overflow-x-auto overflow-y-hidden p-1 touch-pan-x md:w-44 md:flex-col md:overflow-x-hidden md:overflow-y-auto md:touch-pan-y"
          >
            {tiles.map((tile) => (
              <CallParticipantTile
                key={tile.participantIdentity}
                tile={tile}
                variant="rail"
                showScreenShare={false}
              />
            ))}
          </div>
        </div>
      </section>
    );
  }

  const { columns, rows } = gridLayoutForCount(Math.max(tiles.length, 1));

  return (
    <section
      data-testid="call-stage"
      data-layout="grid"
      aria-label={stageAria}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div
        data-testid="call-stage-grid"
        data-columns={String(columns)}
        data-rows={String(rows)}
        className="grid min-h-0 flex-1 gap-2 overflow-hidden p-2"
        style={
          {
            "--call-stage-columns": columns,
            "--call-stage-rows": rows,
            gridTemplateColumns: "repeat(var(--call-stage-columns), minmax(0, 1fr))",
            gridTemplateRows: "repeat(var(--call-stage-rows), minmax(0, 1fr))",
          } as React.CSSProperties
        }
      >
        {tiles.map((tile) => (
          <CallParticipantTile key={tile.participantIdentity} tile={tile} variant="grid" />
        ))}
      </div>
    </section>
  );
}
