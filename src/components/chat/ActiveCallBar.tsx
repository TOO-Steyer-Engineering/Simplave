"use client";

import React from "react";
import { Mic, MicOff, PhoneOff, Volume2 } from "lucide-react";

import type { ChatCall } from "@/lib/chat/chat-call-types";
import type { ChatLivekitUiState } from "@/lib/chat/livekit-connection-state";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";

type ActiveCallBarProps = {
  call: ChatCall;
  connectionState: ChatLivekitUiState;
  playbackBlocked: boolean;
  resumeAudio: () => Promise<boolean | void>;
  onHangup: (callId: string) => void;
  setMuted: (muted: boolean) => void;
};

const visibleConnectionStates: Record<
  ChatLivekitUiState,
  "connecting" | "connected" | "reconnecting" | "failed"
> = {
  unconfigured: "failed",
  connecting: "connecting",
  connected: "connected",
  reconnecting: "reconnecting",
  disconnected: "connecting",
  failed: "failed",
};

export function ActiveCallBar({
  call,
  connectionState,
  playbackBlocked,
  resumeAudio,
  onHangup,
  setMuted,
}: ActiveCallBarProps) {
  const t = useT();
  const [muted, setMutedLocal] = React.useState(false);
  const visibleConnectionState = visibleConnectionStates[connectionState];

  function toggleMuted() {
    const next = !muted;
    setMutedLocal(next);
    setMuted(next);
  }

  return (
    <div
      data-testid="active-call-bar"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-background/95 px-4 py-3 shadow-lg backdrop-blur supports-backdrop-filter:bg-background/80"
    >
      <div className="mx-auto flex max-w-lg items-center justify-center gap-3">
        <span
          aria-live="polite"
          className="min-w-0 text-sm text-muted-foreground"
        >
          {t(`dashboard.internalChat.call.connection.${visibleConnectionState}`)}
        </span>
        {playbackBlocked ? (
          <Button
            type="button"
            variant="secondary"
            aria-label={t("dashboard.internalChat.call.startAudio")}
            onClick={() => void resumeAudio()}
          >
            <Volume2 className="mr-2 size-4" aria-hidden="true" />
            {t("dashboard.internalChat.call.startAudio")}
          </Button>
        ) : null}
        <Button
          type="button"
          variant={muted ? "secondary" : "outline"}
          onClick={toggleMuted}
        >
          {muted ? (
            <>
              <MicOff className="mr-2 size-4" aria-hidden="true" />
              {t("dashboard.internalChat.call.unmute")}
            </>
          ) : (
            <>
              <Mic className="mr-2 size-4" aria-hidden="true" />
              {t("dashboard.internalChat.call.mute")}
            </>
          )}
        </Button>
        <Button type="button" variant="destructive" onClick={() => onHangup(call.callId)}>
          <PhoneOff className="mr-2 size-4" aria-hidden="true" />
          {t("dashboard.internalChat.call.hangup")}
        </Button>
      </div>
    </div>
  );
}
