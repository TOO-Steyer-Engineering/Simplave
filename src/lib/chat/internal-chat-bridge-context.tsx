"use client";

import React from "react";
import { fetchChatUnreadCount, fetchIncomingChatCalls } from "@/lib/chat/chat-poll-client";
import type { ChatCallSession } from "@/components/chat/ChatCallProvider";
import type { ChatCall } from "@/lib/chat/chat-call-types";
import { CHAT_CALL_INCOMING_POLL_MS } from "@/lib/chat/chat-call-state";
import { LIVE_NOTIFICATION_SYNC_EVENT, OPEN_CHAT_EVENT } from "@/lib/notifications/live-notification-diff";

export const INTERNAL_CHAT_MESSAGE_POLL_MS = 5000;
export const INTERNAL_CHAT_UNREAD_POLL_MS = 15000;
export const INTERNAL_CHAT_CALLS_HEALTH_POLL_MS = 60000;

/** @deprecated P2.11 removes the split-session adapter. */
export type LivekitSession = Pick<ChatCallSession, "url" | "token">;

export type LivekitHealthSnapshot = {
  configured: boolean;
  signalingReachable: boolean;
};

export const UNREACHABLE_CALLS_HEALTH: LivekitHealthSnapshot = {
  configured: true,
  signalingReachable: false,
};

type InternalChatBridgeContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  roomId: string | null;
  setRoomId: (roomId: string | null) => void;
  unreadCount: number;
  refreshUnreadCount: () => void;
  incomingCalls: ChatCall[];
  callSession: ChatCallSession | null;
  setCallSession: (session: ChatCallSession | null) => void;
  /** @deprecated P2.11 migrates remaining callers to callSession. */
  activeCall: ChatCall | null;
  /** @deprecated P2.11 migrates remaining callers to setCallSession. */
  setActiveCall: (call: ChatCall | null) => void;
  /** @deprecated P2.11 migrates remaining callers to callSession. */
  livekitSession: LivekitSession | null;
  /** @deprecated P2.11 migrates remaining callers to setCallSession. */
  setLivekitSession: (session: LivekitSession | null) => void;
  callsHealth: LivekitHealthSnapshot | null;
  refreshCallsHealth: () => void;
  refreshIncoming: () => void;
};

const InternalChatBridgeContext = React.createContext<InternalChatBridgeContextValue | null>(null);

export function InternalChatBridgeProvider({
  children,
  enabled = false,
}: {
  children: React.ReactNode;
  enabled?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [roomId, setRoomId] = React.useState<string | null>(null);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [incomingCalls, setIncomingCalls] = React.useState<ChatCall[]>([]);
  const [callSession, setCallSessionState] = React.useState<ChatCallSession | null>(null);
  const callSessionRef = React.useRef<ChatCallSession | null>(null);
  const legacyCallDraftRef = React.useRef<ChatCall | null>(null);
  const [callsHealth, setCallsHealth] = React.useState<LivekitHealthSnapshot | null>(null);
  const healthFetchGenerationRef = React.useRef(0);
  const healthAbortRef = React.useRef<AbortController | null>(null);
  const enabledRef = React.useRef(enabled);
  const mountedRef = React.useRef(true);
  const incomingGenerationRef = React.useRef(0);
  const incomingRequestIdRef = React.useRef(0);
  const incomingRequestRef = React.useRef<{
    generation: number;
    requestId: number;
  } | null>(null);
  const activeSessionCallId = callSession?.call.callId ?? null;

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      incomingGenerationRef.current += 1;
      incomingRequestRef.current = null;
    };
  }, []);

  React.useLayoutEffect(() => {
    enabledRef.current = enabled;
    incomingGenerationRef.current += 1;
    incomingRequestRef.current = null;
  }, [activeSessionCallId, enabled]);

  const setCallSession = React.useCallback((session: ChatCallSession | null) => {
    callSessionRef.current = session;
    legacyCallDraftRef.current = null;
    setCallSessionState(session);
  }, []);

  const setActiveCall = React.useCallback((call: ChatCall | null) => {
    if (!call) {
      setCallSession(null);
      return;
    }

    const current = callSessionRef.current;
    if (current?.call.callId === call.callId) {
      setCallSession({ ...current, call });
      return;
    }

    setCallSession(null);
    legacyCallDraftRef.current = call;
  }, [setCallSession]);

  const setLivekitSession = React.useCallback((session: LivekitSession | null) => {
    if (!session) {
      setCallSession(null);
      return;
    }

    const current = callSessionRef.current;
    const call = legacyCallDraftRef.current ?? current?.call ?? null;
    if (!call) return;

    setCallSession({
      call,
      url: session.url,
      token: session.token,
      devices: current?.call.callId === call.callId ? current.devices : {
        microphoneDeviceId: null,
        cameraDeviceId: null,
      },
    });
  }, [setCallSession]);

  const applyCallsHealth = React.useCallback(
    (generation: number, snapshot: LivekitHealthSnapshot) => {
      if (generation !== healthFetchGenerationRef.current) return;
      if (!enabledRef.current) return;
      setCallsHealth(snapshot);
    },
    [],
  );

  const refreshCallsHealth = React.useCallback(() => {
    if (!enabled) return;

    healthAbortRef.current?.abort();
    const controller = new AbortController();
    healthAbortRef.current = controller;
    const generation = ++healthFetchGenerationRef.current;

    void fetch("/api/chat/calls/health", { signal: controller.signal })
      .then(async (response) => {
        if (generation !== healthFetchGenerationRef.current || !enabledRef.current) return;
        if (!response.ok) {
          applyCallsHealth(generation, UNREACHABLE_CALLS_HEALTH);
          return;
        }
        const data = (await response.json()) as Partial<LivekitHealthSnapshot>;
        if (generation !== healthFetchGenerationRef.current || !enabledRef.current) return;
        if (
          typeof data.configured === "boolean" &&
          typeof data.signalingReachable === "boolean"
        ) {
          applyCallsHealth(generation, {
            configured: data.configured,
            signalingReachable: data.signalingReachable,
          });
          return;
        }
        applyCallsHealth(generation, UNREACHABLE_CALLS_HEALTH);
      })
      .catch((error: unknown) => {
        if (generation !== healthFetchGenerationRef.current || !enabledRef.current) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        applyCallsHealth(generation, UNREACHABLE_CALLS_HEALTH);
      });
  }, [applyCallsHealth, enabled]);

  const refreshIncoming = React.useCallback(() => {
    if (
      !mountedRef.current
      || !enabledRef.current
      || callSessionRef.current !== null
    ) {
      return;
    }

    const generation = incomingGenerationRef.current;
    if (incomingRequestRef.current?.generation === generation) return;

    const requestId = ++incomingRequestIdRef.current;
    incomingRequestRef.current = { generation, requestId };

    void Promise.resolve()
      .then(() => fetchIncomingChatCalls())
      .then((result) => {
        if (
          !mountedRef.current
          || !enabledRef.current
          || callSessionRef.current !== null
          || generation !== incomingGenerationRef.current
          || incomingRequestRef.current?.requestId !== requestId
        ) {
          return;
        }
        if (result.ok) setIncomingCalls(result.calls);
      })
      .catch(() => {
        // Keep the last known incoming list; transient failures must not flicker.
      })
      .finally(() => {
        if (incomingRequestRef.current?.requestId === requestId) {
          incomingRequestRef.current = null;
        }
      });
  }, []);

  const refreshUnreadCount = React.useCallback(() => {
    if (!enabled) return;
    void fetchChatUnreadCount().then((result) => {
      if (result.ok) setUnreadCount(result.count);
    });
  }, [enabled]);

  React.useEffect(() => {
    if (!enabled) return;
    function onOpen(e: Event) {
      const nextRoomId = (e as CustomEvent<{ roomId?: string }>).detail?.roomId;
      if (nextRoomId) setRoomId(nextRoomId);
      setOpen(true);
    }
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, [enabled]);

  React.useEffect(() => {
    if (!enabled) {
      setUnreadCount(0);
      return;
    }
    refreshUnreadCount();
    const interval = window.setInterval(refreshUnreadCount, INTERNAL_CHAT_UNREAD_POLL_MS);
    function onSync() {
      refreshUnreadCount();
    }
    window.addEventListener(LIVE_NOTIFICATION_SYNC_EVENT, onSync);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener(LIVE_NOTIFICATION_SYNC_EVENT, onSync);
    };
  }, [enabled, refreshUnreadCount]);

  React.useEffect(() => {
    if (!enabled) {
      setIncomingCalls([]);
      setCallSession(null);
      return;
    }
    if (activeSessionCallId) {
      setIncomingCalls([]);
      return;
    }
    refreshIncoming();
    const interval = window.setInterval(refreshIncoming, CHAT_CALL_INCOMING_POLL_MS);
    return () => window.clearInterval(interval);
  }, [activeSessionCallId, enabled, refreshIncoming, setCallSession]);

  React.useEffect(() => {
    if (!enabled) {
      healthAbortRef.current?.abort();
      healthAbortRef.current = null;
      healthFetchGenerationRef.current += 1;
      setCallsHealth(null);
      return;
    }
    refreshCallsHealth();
    const interval = window.setInterval(refreshCallsHealth, INTERNAL_CHAT_CALLS_HEALTH_POLL_MS);
    function onFocus() {
      refreshCallsHealth();
    }
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      healthAbortRef.current?.abort();
      healthAbortRef.current = null;
      healthFetchGenerationRef.current += 1;
    };
  }, [enabled, refreshCallsHealth]);

  const value = React.useMemo(
    () => ({
      open,
      setOpen,
      roomId,
      setRoomId,
      unreadCount,
      refreshUnreadCount,
      incomingCalls,
      callSession,
      setCallSession,
      activeCall: callSession?.call ?? null,
      setActiveCall,
      livekitSession: callSession
        ? { url: callSession.url, token: callSession.token }
        : null,
      setLivekitSession,
      callsHealth,
      refreshCallsHealth,
      refreshIncoming,
    }),
    [
      open,
      roomId,
      unreadCount,
      refreshUnreadCount,
      incomingCalls,
      callSession,
      setCallSession,
      setActiveCall,
      setLivekitSession,
      callsHealth,
      refreshCallsHealth,
      refreshIncoming,
    ],
  );

  return (
    <InternalChatBridgeContext.Provider value={value}>{children}</InternalChatBridgeContext.Provider>
  );
}

export function useInternalChatBridge(): InternalChatBridgeContextValue {
  const ctx = React.useContext(InternalChatBridgeContext);
  if (!ctx) {
    throw new Error("useInternalChatBridge must be used within InternalChatBridgeProvider");
  }
  return ctx;
}

export function useInternalChatBridgeOptional(): InternalChatBridgeContextValue | null {
  return React.useContext(InternalChatBridgeContext);
}
