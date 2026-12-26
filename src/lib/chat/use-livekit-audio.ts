"use client";

import {
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client";
import React from "react";

import {
  classifyLivekitConnectError,
  mapLivekitConnectionState,
  type ChatLivekitFailureKind,
  type ChatLivekitUiState,
} from "@/lib/chat/livekit-connection-state";

type TrackHandlers = {
  onTrackSubscribed: (
    track: RemoteTrack,
    publication: RemoteTrackPublication,
    participant: RemoteParticipant,
  ) => void;
  onTrackUnsubscribed: (
    track: RemoteTrack,
    publication: RemoteTrackPublication,
    participant: RemoteParticipant,
  ) => void;
  onConnectionStateChanged: (state: ConnectionState) => void;
  onDisconnected: () => void;
};

function trackElementKey(
  track: RemoteTrack,
  publication: RemoteTrackPublication,
): string {
  return track.sid ?? publication.trackSid;
}

export function useLivekitAudio(): {
  connect(url: string, token: string): Promise<void>;
  disconnect(): void;
  setMuted(muted: boolean): Promise<void>;
  resumeAudio(): Promise<boolean | void>;
  playbackBlocked: boolean;
  connectionState: ChatLivekitUiState;
  failureKind: ChatLivekitFailureKind | null;
} {
  const roomRef = React.useRef<Room | null>(null);
  const connectGenerationRef = React.useRef(0);
  const intentionalDisconnectRef = React.useRef(false);
  const audioContainerRef = React.useRef<HTMLDivElement | null>(null);
  const trackElementsRef = React.useRef(
    new Map<string, { track: RemoteTrack; audio: HTMLAudioElement }>(),
  );
  const handlersRef = React.useRef<TrackHandlers | null>(null);

  const [connectionState, setConnectionState] =
    React.useState<ChatLivekitUiState>("disconnected");
  const [failureKind, setFailureKind] = React.useState<ChatLivekitFailureKind | null>(
    null,
  );
  const [playbackBlocked, setPlaybackBlocked] = React.useState(false);

  const ensureAudioContainer = React.useCallback(() => {
    if (!audioContainerRef.current) {
      const container = document.createElement("div");
      container.hidden = true;
      container.setAttribute("data-livekit-remote-audio", "");
      document.body.appendChild(container);
      audioContainerRef.current = container;
    }
    return audioContainerRef.current;
  }, []);

  const removeRoomListeners = React.useCallback((room: Room) => {
    const handlers = handlersRef.current;
    if (!handlers) return;
    room.off(RoomEvent.TrackSubscribed, handlers.onTrackSubscribed);
    room.off(RoomEvent.TrackUnsubscribed, handlers.onTrackUnsubscribed);
    room.off(RoomEvent.ConnectionStateChanged, handlers.onConnectionStateChanged);
    room.off(RoomEvent.Disconnected, handlers.onDisconnected);
    handlersRef.current = null;
  }, []);

  const teardownRoom = React.useCallback(
    (room: Room | null, options?: { detachAudio?: boolean }) => {
      if (!room) return;
      removeRoomListeners(room);
      if (options?.detachAudio !== false) {
        for (const [key, entry] of trackElementsRef.current.entries()) {
          entry.track.detach(entry.audio);
          entry.audio.remove();
          trackElementsRef.current.delete(key);
        }
        audioContainerRef.current?.remove();
        audioContainerRef.current = null;
      }
    },
    [removeRoomListeners],
  );

  const disconnect = React.useCallback(() => {
    connectGenerationRef.current += 1;
    intentionalDisconnectRef.current = true;

    const room = roomRef.current;
    if (!room) {
      setConnectionState("disconnected");
      setFailureKind(null);
      setPlaybackBlocked(false);
      return;
    }

    roomRef.current = null;
    teardownRoom(room);
    void room.disconnect().catch(() => {
      // ignore disconnect errors during cleanup
    });
    setConnectionState("disconnected");
    setFailureKind(null);
    setPlaybackBlocked(false);
  }, [teardownRoom]);

  const resumeAudio = React.useCallback(async (): Promise<boolean> => {
    const room = roomRef.current;
    if (!room) {
      setPlaybackBlocked(false);
      return false;
    }
    try {
      await room.startAudio();
      setPlaybackBlocked(false);
      return true;
    } catch {
      setPlaybackBlocked(true);
      return false;
    }
  }, []);

  const connect = React.useCallback(
    async (url: string, token: string) => {
      const generation = ++connectGenerationRef.current;
      intentionalDisconnectRef.current = false;
      setConnectionState("connecting");
      setFailureKind(null);
      setPlaybackBlocked(false);

      const room = new Room();
      roomRef.current = room;

      const onTrackSubscribed = (
        track: RemoteTrack,
        publication: RemoteTrackPublication,
        _participant: RemoteParticipant,
      ) => {
        if (track.kind !== Track.Kind.Audio) return;
        const key = trackElementKey(track, publication);
        if (trackElementsRef.current.has(key)) return;

        const audio = document.createElement("audio");
        audio.autoplay = true;
        ensureAudioContainer().appendChild(audio);
        track.attach(audio);
        trackElementsRef.current.set(key, { track, audio });
      };

      const onTrackUnsubscribed = (
        track: RemoteTrack,
        publication: RemoteTrackPublication,
        _participant: RemoteParticipant,
      ) => {
        if (track.kind !== Track.Kind.Audio) return;
        const key = trackElementKey(track, publication);
        const entry = trackElementsRef.current.get(key);
        if (!entry) return;
        track.detach(entry.audio);
        entry.audio.remove();
        trackElementsRef.current.delete(key);
      };

      const onConnectionStateChanged = (state: ConnectionState) => {
        if (generation !== connectGenerationRef.current) return;
        const mapped = mapLivekitConnectionState(state);
        setConnectionState(mapped);
        if (mapped === "reconnecting" || mapped === "connected") {
          setFailureKind(null);
        }
      };

      const onDisconnected = () => {
        if (generation !== connectGenerationRef.current) return;
        if (intentionalDisconnectRef.current) return;
        setConnectionState("failed");
        setFailureKind("connection_failed");
      };

      handlersRef.current = {
        onTrackSubscribed,
        onTrackUnsubscribed,
        onConnectionStateChanged,
        onDisconnected,
      };

      room.on(RoomEvent.TrackSubscribed, onTrackSubscribed);
      room.on(RoomEvent.TrackUnsubscribed, onTrackUnsubscribed);
      room.on(RoomEvent.ConnectionStateChanged, onConnectionStateChanged);
      room.on(RoomEvent.Disconnected, onDisconnected);

      try {
        try {
          await room.connect(url, token);
        } catch (error) {
          if (generation !== connectGenerationRef.current) return;
          const kind = classifyLivekitConnectError(error);
          setFailureKind(kind);
          setConnectionState("failed");
          teardownRoom(room);
          roomRef.current = null;
          throw error;
        }

        if (generation !== connectGenerationRef.current) {
          teardownRoom(room);
          void room.disconnect().catch(() => {});
          return;
        }

        try {
          await room.localParticipant.setMicrophoneEnabled(true);
        } catch (error) {
          if (generation !== connectGenerationRef.current) return;
          const kind = classifyLivekitConnectError(error);
          setFailureKind(kind);
          setConnectionState("failed");
          teardownRoom(room);
          roomRef.current = null;
          void room.disconnect().catch(() => {});
          throw error;
        }

        if (generation !== connectGenerationRef.current) {
          teardownRoom(room);
          void room.disconnect().catch(() => {});
          return;
        }

        void room.startAudio().then(
          () => setPlaybackBlocked(false),
          () => {
            // Autoplay restrictions must not fail the call or look like mic errors.
            setPlaybackBlocked(true);
          },
        );

        setConnectionState("connected");
        setFailureKind(null);
      } catch (error) {
        if (generation === connectGenerationRef.current) {
          roomRef.current = null;
        }
        throw error;
      }
    },
    [ensureAudioContainer, teardownRoom],
  );

  const setMuted = React.useCallback(async (muted: boolean) => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.setMicrophoneEnabled(!muted);
    } catch (error) {
      const kind = classifyLivekitConnectError(error);
      setFailureKind(kind);
      setConnectionState("failed");
    }
  }, []);

  React.useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    connect,
    disconnect,
    setMuted,
    resumeAudio,
    playbackBlocked,
    connectionState,
    failureKind,
  };
}
