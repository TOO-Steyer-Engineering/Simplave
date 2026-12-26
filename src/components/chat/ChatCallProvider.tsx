"use client";

import {
  LiveKitRoom,
  RoomAudioRenderer,
  useRoomContext,
} from "@livekit/components-react";
import {
  ConnectionState,
  MediaDeviceFailure,
  RoomEvent,
  type RoomOptions,
} from "livekit-client";
import React from "react";

import {
  classifyCallServerError,
  mapLivekitConnectionState,
  type CallUiConnectionState,
} from "@/lib/chat/call-connection-state";
import type {
  ChatCall,
  ChatCallDeviceSelection,
} from "@/lib/chat/chat-call-types";

export type ChatCallSession = {
  call: ChatCall;
  url: string;
  token: string;
  devices: ChatCallDeviceSelection;
};

function buildRoomOptions(devices: ChatCallDeviceSelection): RoomOptions {
  const options: RoomOptions = {
    adaptiveStream: true,
    dynacast: true,
  };

  if (devices.microphoneDeviceId) {
    options.audioCaptureDefaults = { deviceId: devices.microphoneDeviceId };
  }

  if (devices.cameraDeviceId) {
    options.videoCaptureDefaults = { deviceId: devices.cameraDeviceId };
  }

  return options;
}

function mapMediaDeviceFailure(
  failure?: MediaDeviceFailure,
  kind?: MediaDeviceKind,
): CallUiConnectionState | null {
  if (failure === MediaDeviceFailure.PermissionDenied && kind === "videoinput") {
    return "camera_denied";
  }

  if (
    failure === MediaDeviceFailure.NotFound ||
    failure === MediaDeviceFailure.DeviceInUse
  ) {
    return "device_removed";
  }

  return null;
}

const ACTIVE_CONNECTION_STATES = new Set<CallUiConnectionState>([
  "connecting",
  "connected",
  "reconnecting",
]);

function ChatCallConnectionBridge({
  onConnectionState,
}: {
  onConnectionState(state: CallUiConnectionState): void;
}) {
  const room = useRoomContext();
  const onConnectionStateRef = React.useRef(onConnectionState);
  const hasSeenActiveConnectionRef = React.useRef(false);
  onConnectionStateRef.current = onConnectionState;

  React.useEffect(() => {
    hasSeenActiveConnectionRef.current = false;

    const handleConnectionStateChanged = (state: ConnectionState) => {
      const mapped = mapLivekitConnectionState(state);

      if (ACTIVE_CONNECTION_STATES.has(mapped)) {
        hasSeenActiveConnectionRef.current = true;
        onConnectionStateRef.current(mapped);
        return;
      }

      if (mapped === "disconnected" && !hasSeenActiveConnectionRef.current) {
        return;
      }

      onConnectionStateRef.current(mapped);
    };

    room.on(RoomEvent.ConnectionStateChanged, handleConnectionStateChanged);

    return () => {
      room.off(RoomEvent.ConnectionStateChanged, handleConnectionStateChanged);
    };
  }, [room]);

  return null;
}

export function ChatCallProvider({
  session,
  userId: _userId,
  onConnectionState,
  onDisconnected,
  children,
}: {
  session: ChatCallSession;
  userId: string;
  onConnectionState(state: CallUiConnectionState): void;
  onDisconnected(): void;
  children: React.ReactNode;
}): React.ReactElement {
  const onConnectionStateRef = React.useRef(onConnectionState);
  const onDisconnectedRef = React.useRef(onDisconnected);
  onConnectionStateRef.current = onConnectionState;
  onDisconnectedRef.current = onDisconnected;

  const handleError = React.useCallback((error: Error) => {
    const serverIssue = classifyCallServerError(error);
    onConnectionStateRef.current(serverIssue ?? "failed");
  }, []);

  const handleMediaDeviceFailure = React.useCallback(
    (failure?: MediaDeviceFailure, kind?: MediaDeviceKind) => {
      const issue = mapMediaDeviceFailure(failure, kind);
      if (issue) {
        onConnectionStateRef.current(issue);
        return;
      }
      onConnectionStateRef.current("failed");
    },
    [],
  );

  const handleDisconnected = React.useCallback(() => {
    onDisconnectedRef.current();
  }, []);

  const roomOptions = React.useMemo(
    () => buildRoomOptions(session.devices),
    [session.devices],
  );

  const videoEnabled = session.call.mediaMode === "video";

  return (
    <LiveKitRoom
      serverUrl={session.url}
      token={session.token}
      connect
      audio
      video={videoEnabled}
      options={roomOptions}
      onDisconnected={handleDisconnected}
      onError={handleError}
      onMediaDeviceFailure={handleMediaDeviceFailure}
    >
      <ChatCallConnectionBridge onConnectionState={onConnectionState} />
      <RoomAudioRenderer />
      {children}
    </LiveKitRoom>
  );
}
