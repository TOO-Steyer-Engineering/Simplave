"use client";

import { VideoTrack } from "@livekit/components-react";
import {
  isTrackReference,
  type TrackReference,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-core";
import { MicOff, MonitorUp, VideoOff } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { sidebarUserInitials } from "@/lib/hr/sidebar-user-display-name";
import { cn } from "@/lib/utils";

import type { CallStageTile } from "./CallStage";

export function isRenderableVideoTrack(
  trackRef: TrackReferenceOrPlaceholder | null,
): boolean {
  if (!trackRef || !isTrackReference(trackRef)) {
    return false;
  }

  const publication = trackRef.publication;
  return publication.isSubscribed && !publication.isMuted;
}

const CALL_STAGE_I18N = {
  local: "dashboard.internalChat.call.stage.local",
  screenShare: "dashboard.internalChat.call.stage.screenShare",
  cameraOff: "dashboard.internalChat.call.stage.cameraOff",
  microphoneMuted: "dashboard.internalChat.call.stage.microphoneMuted",
  speaking: "dashboard.internalChat.call.stage.speaking",
} as const;

const CALL_STAGE_FALLBACKS: Record<string, string> = {
  [CALL_STAGE_I18N.local]: "Du",
  [CALL_STAGE_I18N.screenShare]: "Bildschirm",
  [CALL_STAGE_I18N.cameraOff]: "Kamera aus",
  [CALL_STAGE_I18N.microphoneMuted]: "Mikrofon stumm",
  [CALL_STAGE_I18N.speaking]: "Spricht",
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

function resolveRenderableTrack(
  trackRef: TrackReferenceOrPlaceholder | null,
): TrackReference | null {
  if (!trackRef || !isRenderableVideoTrack(trackRef) || !isTrackReference(trackRef)) {
    return null;
  }

  return trackRef;
}

export type CallParticipantTileProps = {
  tile: CallStageTile;
  variant?: "grid" | "rail";
  showScreenShare?: boolean;
};

export function CallParticipantTile({
  tile,
  variant = "grid",
  showScreenShare = false,
}: CallParticipantTileProps) {
  const t = useT();
  const initials = sidebarUserInitials(tile.displayName);
  const cameraTrack = tile.cameraEnabled
    ? resolveRenderableTrack(tile.cameraTrackRef)
    : null;
  const screenShareTrack =
    showScreenShare ? resolveRenderableTrack(tile.screenShareTrackRef) : null;
  const activeVideoTrack = screenShareTrack ?? cameraTrack;
  const cameraEnabled = tile.cameraEnabled;
  const localLabel = translateCallStageLabel(t, CALL_STAGE_I18N.local);
  const speakingLabel = translateCallStageLabel(t, CALL_STAGE_I18N.speaking);
  const mutedLabel = translateCallStageLabel(t, CALL_STAGE_I18N.microphoneMuted);
  const cameraOffLabel = translateCallStageLabel(t, CALL_STAGE_I18N.cameraOff);
  const screenShareLabel = translateCallStageLabel(t, CALL_STAGE_I18N.screenShare);
  const statusParts = [
    tile.isSpeaking ? speakingLabel : null,
    tile.microphoneEnabled ? null : mutedLabel,
    cameraEnabled ? null : cameraOffLabel,
    screenShareTrack ? screenShareLabel : null,
    tile.isLocal ? localLabel : null,
  ].filter((part): part is string => Boolean(part));

  const ariaLabel = [tile.displayName, ...statusParts].join(", ");

  return (
    <article
      data-testid={`call-participant-tile-${tile.participantIdentity}`}
      data-variant={variant}
      data-local={tile.isLocal ? "true" : "false"}
      data-speaking={tile.isSpeaking ? "true" : "false"}
      data-microphone-enabled={tile.microphoneEnabled ? "true" : "false"}
      data-camera-enabled={cameraEnabled ? "true" : "false"}
      aria-label={ariaLabel}
      className={cn(
        "relative isolate min-h-0 min-w-0 overflow-hidden rounded-lg border border-border bg-muted/40",
        variant === "rail" && "h-24 w-36 shrink-0 md:h-28 md:w-full",
        tile.isSpeaking && "ring-2 ring-primary/40",
      )}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <Avatar
          size="lg"
          className="size-16 rounded-[5px] after:rounded-[5px] md:size-20"
        >
          <AvatarFallback className="rounded-[5px] text-sm font-medium md:text-base">
            {initials}
          </AvatarFallback>
        </Avatar>
      </div>

      {activeVideoTrack ? (
        <VideoTrack
          trackRef={activeVideoTrack}
          data-testid={`call-participant-video-${tile.participantIdentity}`}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-background/90 via-background/50 to-transparent p-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-foreground">{tile.displayName}</p>
          {tile.isLocal ? (
            <Badge variant="secondary" className="mt-1">
              {localLabel}
            </Badge>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {screenShareTrack ? (
            <Badge variant="outline" aria-label={screenShareLabel}>
              <MonitorUp aria-hidden="true" />
              {screenShareLabel}
            </Badge>
          ) : null}
          {!tile.microphoneEnabled ? (
            <Badge variant="destructive" aria-label={mutedLabel}>
              <MicOff aria-hidden="true" />
            </Badge>
          ) : null}
          {!cameraEnabled ? (
            <Badge variant="neutral" aria-label={cameraOffLabel}>
              <VideoOff aria-hidden="true" />
            </Badge>
          ) : null}
        </div>
      </div>
    </article>
  );
}
