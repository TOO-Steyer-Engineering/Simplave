"use client";

import * as React from "react";
import { AlertCircle, Mic, Video } from "lucide-react";

import { CallDeviceSelector } from "@/components/chat/CallDeviceSelector";
import { CALL_START_I18N, translateCallStart } from "@/components/chat/call-start-i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import type { ChatCallDeviceSelection, ChatCallMediaMode } from "@/lib/chat/chat-call-types";
import { MOBILE_TAP_ROW_CLASS } from "@/lib/ui/mobile-tap";
import { cn } from "@/lib/utils";

export type CallStartSelection = ChatCallDeviceSelection & {
  mediaMode: ChatCallMediaMode;
};

type CallStartDialogProps = {
  open: boolean;
  roomName: string;
  memberCount: number;
  initialMode: ChatCallMediaMode;
  pending?: boolean;
  onOpenChange(open: boolean): void;
  onStart(selection: CallStartSelection): void;
};

type MicErrorKind = "denied" | "unavailable";

function isCameraMediaError(error: unknown): boolean {
  if (!(error instanceof DOMException)) {
    return false;
  }

  return (
    error.name === "NotAllowedError" ||
    error.name === "PermissionDeniedError" ||
    error.name === "NotFoundError" ||
    error.name === "NotReadableError" ||
    error.name === "OverconstrainedError"
  );
}

function isMicrophoneMediaError(error: unknown): MicErrorKind | null {
  if (!(error instanceof DOMException)) {
    return null;
  }

  if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
    return "denied";
  }

  if (
    error.name === "NotFoundError" ||
    error.name === "NotReadableError" ||
    error.name === "OverconstrainedError"
  ) {
    return "unavailable";
  }

  return null;
}

function buildMediaConstraints(
  mediaMode: ChatCallMediaMode,
  microphoneDeviceId: string | null,
  cameraDeviceId: string | null,
  includeVideo: boolean,
): MediaStreamConstraints {
  const audio =
    microphoneDeviceId
      ? { deviceId: { exact: microphoneDeviceId } }
      : true;

  if (mediaMode !== "video" || !includeVideo) {
    return { audio, video: false };
  }

  const video = cameraDeviceId ? { deviceId: { exact: cameraDeviceId } } : true;
  return { audio, video };
}

function pickDefaultDeviceId(devices: MediaDeviceInfo[]): string | null {
  return devices[0]?.deviceId ?? null;
}

function resolveDeviceLists(devices: MediaDeviceInfo[]) {
  const microphones = devices.filter((device) => device.kind === "audioinput");
  const cameras = devices.filter((device) => device.kind === "videoinput");
  return { microphones, cameras };
}

function reconcileDeviceId(
  deviceId: string | null,
  devices: MediaDeviceInfo[],
): string | null {
  if (!deviceId) {
    return pickDefaultDeviceId(devices);
  }

  return devices.some((device) => device.deviceId === deviceId)
    ? deviceId
    : pickDefaultDeviceId(devices);
}

function streamHasVideoTrack(stream: MediaStream | null): boolean {
  return Boolean(stream && stream.getVideoTracks().length > 0);
}

export function CallStartDialog({
  open,
  roomName,
  memberCount,
  initialMode,
  pending = false,
  onOpenChange,
  onStart,
}: CallStartDialogProps): React.ReactElement {
  const t = useT();
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const generationRef = React.useRef(0);
  const cameraUnavailableRef = React.useRef(false);

  const [mediaMode, setMediaMode] = React.useState<ChatCallMediaMode>(initialMode);
  const [microphones, setMicrophones] = React.useState<MediaDeviceInfo[]>([]);
  const [cameras, setCameras] = React.useState<MediaDeviceInfo[]>([]);
  const [microphoneDeviceId, setMicrophoneDeviceId] = React.useState<string | null>(null);
  const [cameraDeviceId, setCameraDeviceId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [previewStream, setPreviewStream] = React.useState<MediaStream | null>(null);
  const [cameraUnavailable, setCameraUnavailable] = React.useState(false);
  const [micError, setMicError] = React.useState<MicErrorKind | null>(null);

  const mediaModeRef = React.useRef(mediaMode);
  const microphoneDeviceIdRef = React.useRef(microphoneDeviceId);
  const cameraDeviceIdRef = React.useRef(cameraDeviceId);

  React.useEffect(() => {
    mediaModeRef.current = mediaMode;
  }, [mediaMode]);

  React.useEffect(() => {
    microphoneDeviceIdRef.current = microphoneDeviceId;
  }, [microphoneDeviceId]);

  React.useEffect(() => {
    cameraDeviceIdRef.current = cameraDeviceId;
  }, [cameraDeviceId]);

  const stopStream = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setPreviewStream(null);
  }, []);

  const attachPreviewStream = React.useCallback((video: HTMLVideoElement | null) => {
    if (!video) {
      return;
    }

    const stream = streamRef.current;
    if (streamHasVideoTrack(stream)) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      const playResult = video.play();
      if (playResult !== undefined) {
        void playResult.catch(() => undefined);
      }
      return;
    }

    video.srcObject = null;
  }, []);

  const previewVideoRef = React.useCallback(
    (node: HTMLVideoElement | null) => {
      videoRef.current = node;
      attachPreviewStream(node);
    },
    [attachPreviewStream],
  );

  React.useEffect(() => {
    attachPreviewStream(videoRef.current);
  }, [attachPreviewStream, previewStream]);

  const releasePreview = React.useCallback(() => {
    generationRef.current += 1;
    stopStream();
    setLoading(false);
    setMicError(null);
    setCameraUnavailable(false);
    cameraUnavailableRef.current = false;
  }, [stopStream]);

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        releasePreview();
        onOpenChange(false);
        return;
      }

      onOpenChange(true);
    },
    [onOpenChange, releasePreview],
  );

  const refreshDevices = React.useCallback(async (generation: number) => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      return;
    }

    const devices = await navigator.mediaDevices.enumerateDevices();
    if (generation !== generationRef.current) {
      return;
    }

    const lists = resolveDeviceLists(devices);
    setMicrophones(lists.microphones);
    setCameras(lists.cameras);
    setMicrophoneDeviceId((current) =>
      reconcileDeviceId(current, lists.microphones),
    );
    setCameraDeviceId((current) => {
      if (mediaModeRef.current !== "video" || cameraUnavailableRef.current) {
        return null;
      }
      return reconcileDeviceId(current, lists.cameras);
    });
  }, []);

  const acquirePreview = React.useCallback(
    async (
      nextMode: ChatCallMediaMode,
      nextMicrophoneId: string | null,
      nextCameraId: string | null,
    ) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMicError("unavailable");
        setLoading(false);
        return;
      }

      const generation = ++generationRef.current;
      stopStream();
      setLoading(true);
      setMicError(null);
      setCameraUnavailable(false);
      cameraUnavailableRef.current = false;

      let cameraFailed = false;

      const attempt = async (includeVideo: boolean): Promise<MediaStream | null> => {
        const constraints = buildMediaConstraints(
          nextMode,
          nextMicrophoneId,
          nextCameraId,
          includeVideo,
        );

        try {
          return await navigator.mediaDevices.getUserMedia(constraints);
        } catch (error) {
          if (generation !== generationRef.current) {
            return null;
          }

          if (nextMode === "video" && includeVideo && isCameraMediaError(error)) {
            cameraFailed = true;
            cameraUnavailableRef.current = true;
            setCameraUnavailable(true);
            return attempt(false);
          }

          const microphoneError = isMicrophoneMediaError(error);
          if (microphoneError) {
            setMicError(microphoneError);
            return null;
          }

          if (nextMode === "video" && includeVideo) {
            cameraFailed = true;
            cameraUnavailableRef.current = true;
            setCameraUnavailable(true);
            return attempt(false);
          }

          setMicError("unavailable");
          return null;
        }
      };

      const stream = await attempt(nextMode === "video");
      if (generation !== generationRef.current) {
        stream?.getTracks().forEach((track) => track.stop());
        return;
      }

      if (!stream) {
        setLoading(false);
        return;
      }

      streamRef.current = stream;

      const audioTrack = stream.getAudioTracks()[0];
      const videoTrack = stream.getVideoTracks()[0];
      const resolvedMicrophoneId =
        audioTrack?.getSettings().deviceId ?? nextMicrophoneId ?? null;
      const resolvedCameraId =
        nextMode === "video"
          ? videoTrack?.getSettings().deviceId ?? (cameraFailed ? null : nextCameraId)
          : null;

      setMicrophoneDeviceId(resolvedMicrophoneId);
      setCameraDeviceId(resolvedCameraId);
      setPreviewStream(videoTrack ? stream : null);

      await refreshDevices(generation);
      if (generation === generationRef.current) {
        setLoading(false);
      }
    },
    [refreshDevices, stopStream],
  );

  const openRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) {
      if (openRef.current) {
        releasePreview();
      }
      openRef.current = false;
      return;
    }

    if (!openRef.current) {
      openRef.current = true;
      setMediaMode(initialMode);
      setMicrophoneDeviceId(null);
      setCameraDeviceId(null);
      void acquirePreview(initialMode, null, null);
    }
  }, [acquirePreview, initialMode, open, releasePreview]);

  React.useEffect(() => {
    if (!open || !navigator.mediaDevices) {
      return;
    }

    const handleDeviceChange = () => {
      const generation = generationRef.current;
      void (async () => {
        if (!navigator.mediaDevices?.enumerateDevices) {
          return;
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        if (generation !== generationRef.current) {
          return;
        }

        const lists = resolveDeviceLists(devices);
        const currentMode = mediaModeRef.current;
        const currentMicrophoneId = microphoneDeviceIdRef.current;
        const currentCameraId = cameraDeviceIdRef.current;
        const nextMicrophoneId = reconcileDeviceId(currentMicrophoneId, lists.microphones);
        const nextCameraId =
          currentMode === "video" && !cameraUnavailableRef.current
            ? reconcileDeviceId(currentCameraId, lists.cameras)
            : null;

        setMicrophones(lists.microphones);
        setCameras(lists.cameras);
        setMicrophoneDeviceId(nextMicrophoneId);
        setCameraDeviceId(nextCameraId);

        if (
          nextMicrophoneId !== currentMicrophoneId ||
          nextCameraId !== currentCameraId
        ) {
          void acquirePreview(currentMode, nextMicrophoneId, nextCameraId);
        }
      })();
    };

    navigator.mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener("devicechange", handleDeviceChange);
    };
  }, [acquirePreview, open]);

  React.useEffect(() => () => {
    generationRef.current += 1;
    stopStream();
  }, [stopStream]);

  const handleModeChange = (nextMode: ChatCallMediaMode) => {
    if (pending || nextMode === mediaMode) {
      return;
    }

    setMediaMode(nextMode);
    setCameraDeviceId(nextMode === "audio" ? null : cameraDeviceId);
    void acquirePreview(nextMode, microphoneDeviceId, nextMode === "video" ? cameraDeviceId : null);
  };

  const handleMicrophoneChange = (deviceId: string | null) => {
    if (pending) return;
    setMicrophoneDeviceId(deviceId);
    void acquirePreview(mediaMode, deviceId, cameraDeviceId);
  };

  const handleCameraChange = (deviceId: string | null) => {
    if (pending) return;
    setCameraDeviceId(deviceId);
    setCameraUnavailable(false);
    cameraUnavailableRef.current = false;
    void acquirePreview(mediaMode, microphoneDeviceId, deviceId);
  };

  const handleCancel = () => {
    handleOpenChange(false);
  };

  const handleStart = () => {
    if (pending || micError || loading || !microphoneDeviceId) {
      return;
    }

    onStart({
      mediaMode,
      microphoneDeviceId,
      cameraDeviceId:
        mediaMode === "video" && !cameraUnavailable ? cameraDeviceId : null,
    });
  };

  const micErrorMessage =
    micError === "denied"
      ? translateCallStart(t, CALL_START_I18N.micDenied)
      : micError === "unavailable"
        ? translateCallStart(t, CALL_START_I18N.microphoneUnavailable)
        : null;

  const startDisabled = pending || Boolean(micError) || loading || !microphoneDeviceId;
  const hasVideoPreview = streamHasVideoTrack(previewStream);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        data-testid="call-start-dialog"
        aria-busy={pending}
        mobileLayout="centered"
        showFullscreenButton={false}
        className="gap-4 sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>{translateCallStart(t, CALL_START_I18N.title)}</DialogTitle>
          <DialogDescription>
            {translateCallStart(t, CALL_START_I18N.description)}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <p className="text-base font-medium text-foreground">{roomName}</p>
            <p className="text-sm text-muted-foreground">
              {translateCallStart(t, CALL_START_I18N.members, { count: memberCount })}
            </p>
          </div>

          <div
            className="grid grid-cols-2 gap-2"
            role="group"
            aria-label={translateCallStart(t, CALL_START_I18N.modeGroupAria)}
          >
            <Button
              type="button"
              variant={mediaMode === "audio" ? "default" : "outline"}
              aria-pressed={mediaMode === "audio"}
              disabled={pending}
              className={cn("justify-center gap-2", MOBILE_TAP_ROW_CLASS)}
              onClick={() => handleModeChange("audio")}
            >
              <Mic className="size-4" aria-hidden="true" />
              {translateCallStart(t, CALL_START_I18N.modeAudio)}
            </Button>
            <Button
              type="button"
              variant={mediaMode === "video" ? "default" : "outline"}
              aria-pressed={mediaMode === "video"}
              disabled={pending}
              className={cn("justify-center gap-2", MOBILE_TAP_ROW_CLASS)}
              onClick={() => handleModeChange("video")}
            >
              <Video className="size-4" aria-hidden="true" />
              {translateCallStart(t, CALL_START_I18N.modeVideo)}
            </Button>
          </div>

          {mediaMode === "video" ? (
            <div
              data-testid="call-start-preview"
              className="relative overflow-hidden rounded-lg border border-border bg-muted"
            >
              {loading ? (
                <div
                  data-testid="call-start-preview-loading"
                  className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-muted px-4 text-center text-sm text-muted-foreground"
                >
                  <Spinner className="size-5" />
                  <span>{translateCallStart(t, CALL_START_I18N.previewLoading)}</span>
                </div>
              ) : null}
              <video
                ref={previewVideoRef}
                data-testid="call-start-preview-video"
                autoPlay
                muted
                playsInline
                className={cn(
                  "aspect-video w-full bg-black object-cover",
                  (loading || !hasVideoPreview) && "invisible",
                )}
              />
              {!loading && !hasVideoPreview ? (
                <div
                  data-testid="call-start-preview-unavailable"
                  className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-muted-foreground"
                >
                  {translateCallStart(t, CALL_START_I18N.cameraDenied)}
                </div>
              ) : null}
            </div>
          ) : null}

          {micErrorMessage ? (
            <Alert variant="destructive" data-testid="call-start-mic-error">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>{micErrorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <CallDeviceSelector
            microphones={microphones}
            cameras={cameras}
            microphoneDeviceId={microphoneDeviceId}
            cameraDeviceId={cameraDeviceId}
            videoEnabled={mediaMode === "video"}
            disabled={pending || Boolean(micError)}
            loading={loading}
            onMicrophoneChange={handleMicrophoneChange}
            onCameraChange={handleCameraChange}
          />
        </div>

        <DialogFooter className="gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            data-testid="call-start-cancel"
            className={MOBILE_TAP_ROW_CLASS}
            onClick={handleCancel}
          >
            {translateCallStart(t, CALL_START_I18N.cancel)}
          </Button>
          <Button
            type="button"
            data-testid="call-start-submit"
            className={MOBILE_TAP_ROW_CLASS}
            disabled={startDisabled}
            onClick={handleStart}
          >
            {pending ? <Spinner className="size-4" /> : null}
            {translateCallStart(
              t,
              pending ? CALL_START_I18N.starting : CALL_START_I18N.start,
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
