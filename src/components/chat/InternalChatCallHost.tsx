"use client";

import { StartAudio } from "@livekit/components-react";
import * as React from "react";

import {
  declineChatCallAction,
  endChatCallForAllAction,
  failChatCallAction,
  getChatCallAction,
  heartbeatChatCallAction,
  joinChatCallAction,
  leaveChatCallAction,
} from "@/app/(main)/dashboard/chat/actions";
import { CallControlsBar } from "@/components/chat/CallControlsBar";
import { CallStage } from "@/components/chat/CallStage";
import { ChatCallProvider, type ChatCallSession } from "@/components/chat/ChatCallProvider";
import { IncomingCallOverlay } from "@/components/chat/IncomingCallOverlay";
import { useT } from "@/i18n/useT";
import {
  callIssueI18nKey,
  type CallUiConnectionState,
} from "@/lib/chat/call-connection-state";
import { createChatCallLivekitFailureGate } from "@/lib/chat/chat-call-livekit-failure-gate";
import { finishChatCallAfterLivekitFailure } from "@/lib/chat/chat-call-livekit-failure-cleanup";
import {
  CHAT_CALL_HEARTBEAT_MS,
  CHAT_CALL_INCOMING_POLL_MS,
  isTerminalStatus,
} from "@/lib/chat/chat-call-state";
import { beaconLeaveChatCall } from "@/lib/chat/chat-call-unload-hangup";
import type { ChatCall } from "@/lib/chat/chat-call-types";
import { useInternalChatBridge } from "@/lib/chat/internal-chat-bridge-context";
import {
  livekitFailureI18nKey,
  type ChatLivekitFailureKind,
} from "@/lib/chat/livekit-connection-state";
import { playIncomingCallBeep } from "@/lib/chat/play-incoming-call-beep";
import { appToast } from "@/lib/ui/app-toast";

const EMPTY_DEVICES = {
  microphoneDeviceId: null,
  cameraDeviceId: null,
} as const;

const IDEMPOTENT_TERMINAL_CALL_ERRORS = new Set([
  "not_active",
  "call_not_found",
]);

function actionErrorMessage(
  t: (key: string) => string,
  error: string,
): string {
  if (error === "call_full") {
    const key = callIssueI18nKey("call_full");
    const translated = t(key);
    if (translated !== key) return translated;
  }

  const fallbackKey = "dashboard.internalChat.call.failed";
  const fallback = t(fallbackKey);
  return fallback !== fallbackKey ? fallback : "Anrufaktion fehlgeschlagen.";
}

function failureReason(kind: ChatLivekitFailureKind): "no_media" | "livekit" {
  return kind === "microphone_denied" || kind === "microphone_unavailable"
    ? "no_media"
    : "livekit";
}

function userIsJoined(call: ChatCall, userId: string): boolean {
  return call.participants?.some(
    (participant) => participant.userId === userId && participant.state === "joined",
  ) === true;
}

export function InternalChatCallHost({
  userId,
}: {
  userId: string;
}): React.ReactElement {
  const t = useT();
  const {
    open,
    incomingCalls,
    callSession,
    setCallSession,
    refreshIncoming,
    setOpen,
    setRoomId,
  } = useInternalChatBridge();
  const [connectionState, setConnectionState] =
    React.useState<CallUiConnectionState>("connecting");
  const sessionRef = React.useRef<ChatCallSession | null>(callSession);
  const beepedCallIdsRef = React.useRef(new Set<string>());
  const incomingActionRef = React.useRef<"join" | "decline" | null>(null);
  const locallyClosingCallIdsRef = React.useRef(new Set<string>());
  const failureGateRef = React.useRef(createChatCallLivekitFailureGate());
  sessionRef.current = callSession;

  const incomingCall = callSession ? null : (incomingCalls[0] ?? null);
  const callId = callSession?.call.callId ?? null;
  const currentUserJoined = callSession
    ? userIsJoined(callSession.call, userId)
    : false;

  const clearLocalSession = React.useCallback((targetCallId: string) => {
    locallyClosingCallIdsRef.current.add(targetCallId);
    if (sessionRef.current?.call.callId === targetCallId) {
      setCallSession(null);
    }
  }, [setCallSession]);

  const finishAfterConnectionFailure = React.useCallback(
    (targetCallId: string, kind: ChatLivekitFailureKind) => {
      if (!failureGateRef.current.tryClaimFailure(targetCallId)) return;

      const key = livekitFailureI18nKey(kind);
      const translated = t(key);
      appToast.error(
        translated !== key
          ? translated
          : actionErrorMessage(t, "connection_failed"),
      );

      void finishChatCallAfterLivekitFailure({
        finishServerCall: () =>
          failChatCallAction(targetCallId, failureReason(kind)),
        disconnect: () => {
          locallyClosingCallIdsRef.current.add(targetCallId);
        },
        clearActiveCall: () => clearLocalSession(targetCallId),
        clearLivekitSession: () => undefined,
        refreshIncoming,
      });
    },
    [clearLocalSession, refreshIncoming, t],
  );

  React.useEffect(() => {
    failureGateRef.current.syncActiveCall(callId);
    if (callId) setConnectionState("connecting");
  }, [callId]);

  React.useEffect(() => {
    if (!incomingCall) return;
    if (beepedCallIdsRef.current.has(incomingCall.callId)) return;
    beepedCallIdsRef.current.add(incomingCall.callId);
    playIncomingCallBeep();
  }, [incomingCall]);

  React.useEffect(() => {
    if (!callId) return;
    let sent = false;

    const leaveOnce = () => {
      if (sent) return;
      sent = true;
      beaconLeaveChatCall(callId);
    };

    window.addEventListener("beforeunload", leaveOnce);
    window.addEventListener("pagehide", leaveOnce);
    return () => {
      window.removeEventListener("beforeunload", leaveOnce);
      window.removeEventListener("pagehide", leaveOnce);
    };
  }, [callId]);

  React.useEffect(() => {
    if (!callId || !currentUserJoined) return;

    const targetCallId = callId;
    let cancelled = false;
    let inFlight = false;

    const heartbeat = async () => {
      if (cancelled || inFlight) return;
      if (sessionRef.current?.call.callId !== targetCallId) return;
      if (!userIsJoined(sessionRef.current.call, userId)) return;

      inFlight = true;
      try {
        await heartbeatChatCallAction(targetCallId);
      } catch {
        // A heartbeat failure is non-terminal. The next bounded interval may retry.
      } finally {
        inFlight = false;
      }
    };

    const interval = window.setInterval(() => {
      void heartbeat();
    }, CHAT_CALL_HEARTBEAT_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [callId, currentUserJoined, userId]);

  React.useEffect(() => {
    if (!callId) return;

    const targetCallId = callId;
    let cancelled = false;
    let inFlight = false;

    const pollCall = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const result = await getChatCallAction(targetCallId);
        if (
          cancelled
          || !result.ok
          || sessionRef.current?.call.callId !== targetCallId
        ) {
          return;
        }

        if (isTerminalStatus(result.call.status)) {
          clearLocalSession(targetCallId);
          refreshIncoming();
          return;
        }

        const current = sessionRef.current;
        if (!current || current.call.callId !== targetCallId) return;
        setCallSession({ ...current, call: result.call });
      } catch {
        // Durable polling is best-effort; keep the connected call alive.
      } finally {
        inFlight = false;
      }
    };

    void pollCall();
    const interval = window.setInterval(() => {
      void pollCall();
    }, CHAT_CALL_INCOMING_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [
    callId,
    clearLocalSession,
    refreshIncoming,
    setCallSession,
  ]);

  const handleJoin = React.useCallback(async (targetCallId: string) => {
    if (incomingActionRef.current) return;
    incomingActionRef.current = "join";
    try {
      const result = await joinChatCallAction(targetCallId);
      if (!result.ok) {
        appToast.error(actionErrorMessage(t, result.error));
        return;
      }
      setCallSession({
        call: result.call,
        url: result.livekitUrl,
        token: result.token,
        devices: EMPTY_DEVICES,
      });
    } catch {
      appToast.error(actionErrorMessage(t, "join_failed"));
    } finally {
      incomingActionRef.current = null;
      refreshIncoming();
    }
  }, [refreshIncoming, setCallSession, t]);

  const handleDecline = React.useCallback(async (targetCallId: string) => {
    if (incomingActionRef.current) return;
    incomingActionRef.current = "decline";
    try {
      const result = await declineChatCallAction(targetCallId);
      if (!result.ok) {
        appToast.error(actionErrorMessage(t, result.error));
      }
    } catch {
      appToast.error(actionErrorMessage(t, "decline_failed"));
    } finally {
      incomingActionRef.current = null;
      refreshIncoming();
    }
  }, [refreshIncoming, t]);

  const handleOpenChat = React.useCallback(() => {
    const roomId = sessionRef.current?.call.roomId;
    if (!roomId) return;
    setRoomId(roomId);
    setOpen(true);
  }, [setOpen, setRoomId]);

  const handleLeave = React.useCallback(async () => {
    const targetCallId = sessionRef.current?.call.callId;
    if (!targetCallId) return;
    locallyClosingCallIdsRef.current.add(targetCallId);
    try {
      const result = await leaveChatCallAction(targetCallId);
      if (!result.ok) {
        appToast.error(actionErrorMessage(t, result.error));
      }
    } catch {
      appToast.error(actionErrorMessage(t, "leave_failed"));
    } finally {
      clearLocalSession(targetCallId);
      refreshIncoming();
    }
  }, [clearLocalSession, refreshIncoming, t]);

  const handleEndForAll = React.useCallback(async () => {
    const targetCallId = sessionRef.current?.call.callId;
    if (!targetCallId) return;
    try {
      const result = await endChatCallForAllAction(targetCallId);
      if (!result.ok) {
        if (IDEMPOTENT_TERMINAL_CALL_ERRORS.has(result.error)) {
          clearLocalSession(targetCallId);
          refreshIncoming();
          return;
        }
        appToast.error(actionErrorMessage(t, result.error));
        return;
      }
      clearLocalSession(targetCallId);
      refreshIncoming();
    } catch {
      appToast.error(actionErrorMessage(t, "end_failed"));
    }
  }, [clearLocalSession, refreshIncoming, t]);

  const handleConnectionState = React.useCallback(
    (state: CallUiConnectionState) => {
      setConnectionState(state);
      const targetCallId = sessionRef.current?.call.callId;
      if (!targetCallId) return;

      if (
        state === "camera_denied"
        || state === "screen_share_cancelled"
        || state === "device_removed"
        || state === "call_full"
      ) {
        const key = callIssueI18nKey(state);
        const translated = t(key);
        appToast.error(
          translated !== key
            ? translated
            : actionErrorMessage(t, state),
        );
        return;
      }

      if (state === "server_unavailable") {
        finishAfterConnectionFailure(targetCallId, "livekit_unreachable");
      } else if (state === "failed") {
        finishAfterConnectionFailure(targetCallId, "connection_failed");
      }
      // "disconnected" is handled only by onDisconnected to avoid double finish.
    },
    [finishAfterConnectionFailure, t],
  );

  const handleDisconnected = React.useCallback(() => {
    const targetCallId = sessionRef.current?.call.callId;
    if (!targetCallId) return;
    if (locallyClosingCallIdsRef.current.delete(targetCallId)) return;
    setConnectionState("disconnected");
    finishAfterConnectionFailure(targetCallId, "connection_failed");
  }, [finishAfterConnectionFailure]);

  return (
    <>
      {incomingCall ? (
        <IncomingCallOverlay
          call={incomingCall}
          onJoin={handleJoin}
          onDecline={handleDecline}
        />
      ) : null}
      {callSession ? (
        <div
          data-testid="global-chat-call-stage"
          data-state={open ? "chat-open" : "foreground"}
          className={`fixed inset-0 flex min-h-0 flex-col bg-background pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] sm:inset-4 sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl ${
            open ? "z-40" : "z-[80]"
          }`}
        >
          <ChatCallProvider
            key={callSession.call.callId}
            session={callSession}
            userId={userId}
            onConnectionState={handleConnectionState}
            onDisconnected={handleDisconnected}
          >
            <div
              data-connection-state={connectionState}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <CallStage call={callSession.call} onOpenChat={handleOpenChat} />
              <CallControlsBar
                call={callSession.call}
                currentUserId={userId}
                onOpenChat={handleOpenChat}
                onLeave={handleLeave}
                onEndForAll={handleEndForAll}
              />
              <StartAudio
                label={t("dashboard.internalChat.call.startAudio")}
                className="absolute left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-10 -translate-x-1/2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg"
              />
            </div>
          </ChatCallProvider>
        </div>
      ) : null}
    </>
  );
}
