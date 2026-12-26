"use client";

import { useLocalParticipant, useRoomContext } from "@livekit/components-react";
import {
  Room,
  RoomEvent,
  Track,
  TrackEvent,
  supportsAudioOutputSelection,
  type LocalParticipant,
  type LocalTrackPublication,
} from "livekit-client";
import {
  Camera,
  CameraOff,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  MonitorX,
  PhoneOff,
  Settings2,
  Users,
} from "lucide-react";
import * as React from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useT } from "@/i18n/useT";
import type { ChatCall } from "@/lib/chat/chat-call-types";
import { appToast } from "@/lib/ui/app-toast";
import { MOBILE_TAP_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import { cn } from "@/lib/utils";

import {
  CALL_CONTROLS_I18N,
  formatCallDeviceLabel,
  isCallInitiator,
  translateCallControls,
} from "./call-controls-i18n";
import {
  resolveCallControlsToastMessage,
  supportsScreenSharing,
  toggleScreenShareEnabled,
} from "./call-controls-media";

export type CallControlsHandler = () => void | Promise<void>;

type BusyAction = "leave" | "openChat" | "endForAll" | "mic" | "camera" | "screen";
type DeviceSwitchKind = "audioinput" | "videoinput" | "audiooutput";

type CallControlsBarProps = {
  call: ChatCall;
  currentUserId: string;
  onOpenChat(): void | Promise<void>;
  onLeave(): void | Promise<void>;
  onEndForAll(): void | Promise<void>;
};

function useAsyncActionGuard() {
  const [busyAction, setBusyAction] = React.useState<BusyAction | null>(null);
  const busyActionRef = React.useRef<BusyAction | null>(null);

  const clearBusy = React.useCallback(() => {
    busyActionRef.current = null;
    setBusyAction(null);
  }, []);

  const runAction = React.useCallback(
    (action: BusyAction, handler: CallControlsHandler | undefined) => {
      if (busyActionRef.current || !handler) {
        return;
      }

      busyActionRef.current = action;
      setBusyAction(action);
      try {
        const result = handler();
        if (result && typeof (result as Promise<void>).then === "function") {
          void Promise.resolve(result)
            .catch(() => undefined)
            .finally(() => {
              clearBusy();
            });
          return;
        }
        clearBusy();
      } catch {
        clearBusy();
      }
    },
    [clearBusy],
  );

  return { busyAction, runAction };
}

function ControlIconButton({
  label,
  pressed,
  disabled,
  onClick,
  children,
  variant = "outline",
  testId,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick(): void;
  children: React.ReactNode;
  variant?: "outline" | "secondary" | "destructive";
  testId?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant={pressed ? "secondary" : variant}
            size="icon"
            className={cn(MOBILE_TAP_TARGET_CLASS, "rounded-full")}
            aria-label={label}
            aria-pressed={pressed}
            disabled={disabled}
            data-testid={testId}
            onClick={onClick}
          >
            {children}
          </Button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function useMediaDevices(room: Room) {
  const [devices, setDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [loading, setLoading] = React.useState(true);

  const refreshDevices = React.useCallback(async () => {
    setLoading(true);
    try {
      const next = await Room.getLocalDevices();
      setDevices(next);
    } catch {
      setDevices([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refreshDevices();

    const handleDeviceChange = () => {
      void refreshDevices();
    };

    room.on(RoomEvent.MediaDevicesChanged, handleDeviceChange);
    if (typeof navigator !== "undefined" && navigator.mediaDevices) {
      navigator.mediaDevices.addEventListener("devicechange", handleDeviceChange);
    }

    return () => {
      room.off(RoomEvent.MediaDevicesChanged, handleDeviceChange);
      if (typeof navigator !== "undefined" && navigator.mediaDevices) {
        navigator.mediaDevices.removeEventListener("devicechange", handleDeviceChange);
      }
    };
  }, [refreshDevices, room]);

  return { devices, loading, refreshDevices };
}

function bindScreenSharePublicationListeners(
  publication: LocalTrackPublication | undefined,
  onNativeEnd: () => void,
): () => void {
  const track = publication?.track;
  if (!track) {
    return () => undefined;
  }

  const handleNativeEnd = () => {
    onNativeEnd();
  };

  track.on(TrackEvent.Ended, handleNativeEnd);
  publication.on("ended", handleNativeEnd);

  return () => {
    track.off(TrackEvent.Ended, handleNativeEnd);
    publication.off("ended", handleNativeEnd);
  };
}

function useScreenShareNativeEndSync(
  room: Room,
  localParticipant: LocalParticipant,
) {
  const nativeEndSyncRef = React.useRef(false);
  const detachListenersRef = React.useRef<(() => void) | null>(null);

  const syncNativeScreenShareEnd = React.useCallback(async () => {
    if (nativeEndSyncRef.current) {
      return;
    }

    nativeEndSyncRef.current = true;
    try {
      if (localParticipant.isScreenShareEnabled) {
        await localParticipant.setScreenShareEnabled(false);
      }
    } catch {
      // Non-terminal: audio call stays connected.
    } finally {
      nativeEndSyncRef.current = false;
    }
  }, [localParticipant]);

  const bindPublication = React.useCallback(
    (publication: LocalTrackPublication | undefined) => {
      detachListenersRef.current?.();
      detachListenersRef.current = bindScreenSharePublicationListeners(publication, () => {
        void syncNativeScreenShareEnd();
      });
    },
    [syncNativeScreenShareEnd],
  );

  React.useEffect(() => {
    bindPublication(
      localParticipant.getTrackPublication(Track.Source.ScreenShare) as
        | LocalTrackPublication
        | undefined,
    );

    const handlePublished = (publication: LocalTrackPublication) => {
      if (publication.source !== Track.Source.ScreenShare) {
        return;
      }
      bindPublication(publication);
    };

    const handleUnpublished = (publication: LocalTrackPublication) => {
      if (publication.source !== Track.Source.ScreenShare) {
        return;
      }
      void syncNativeScreenShareEnd();
      bindPublication(undefined);
    };

    room.on(RoomEvent.LocalTrackPublished, handlePublished);
    room.on(RoomEvent.LocalTrackUnpublished, handleUnpublished);

    return () => {
      room.off(RoomEvent.LocalTrackPublished, handlePublished);
      room.off(RoomEvent.LocalTrackUnpublished, handleUnpublished);
      detachListenersRef.current?.();
      detachListenersRef.current = null;
    };
  }, [bindPublication, localParticipant, room, syncNativeScreenShareEnd]);
}

export function CallControlsBar({
  call,
  currentUserId,
  onOpenChat,
  onLeave,
  onEndForAll,
}: CallControlsBarProps): React.ReactElement {
  const t = useT();
  const room = useRoomContext();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } =
    useLocalParticipant();
  const { busyAction, runAction } = useAsyncActionGuard();
  const [endDialogOpen, setEndDialogOpen] = React.useState(false);
  const [devicesOpen, setDevicesOpen] = React.useState(false);
  const [deviceSwitchBusy, setDeviceSwitchBusy] = React.useState<DeviceSwitchKind | null>(null);
  const { devices, loading: devicesLoading } = useMediaDevices(room);

  useScreenShareNativeEndSync(room, localParticipant);

  const canEndForAll = isCallInitiator(call, currentUserId);
  const outputSupported = supportsAudioOutputSelection();
  const screenShareSupported = supportsScreenSharing();

  const microphones = devices.filter((device) => device.kind === "audioinput");
  const cameras = devices.filter((device) => device.kind === "videoinput");
  const speakers = devices.filter((device) => device.kind === "audiooutput");

  const activeMicrophoneId = room.getActiveDevice("audioinput") ?? microphones[0]?.deviceId ?? "";
  const activeCameraId = room.getActiveDevice("videoinput") ?? cameras[0]?.deviceId ?? "";
  const activeSpeakerId = room.getActiveDevice("audiooutput") ?? speakers[0]?.deviceId ?? "";

  const showMediaToast = React.useCallback(
    (error: unknown, media: "microphone" | "camera" | "screen_share" | "device") => {
      const message = resolveCallControlsToastMessage(t, error, media);
      if (message) {
        appToast.error(message);
      }
    },
    [t],
  );

  const toggleMicrophone = React.useCallback(async () => {
    if (busyAction) {
      return;
    }

    runAction("mic", async () => {
      try {
        await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
      } catch (error) {
        showMediaToast(error, "microphone");
      }
    });
  }, [busyAction, isMicrophoneEnabled, localParticipant, runAction, showMediaToast]);

  const toggleCamera = React.useCallback(async () => {
    if (busyAction) {
      return;
    }

    runAction("camera", async () => {
      try {
        await localParticipant.setCameraEnabled(!isCameraEnabled);
      } catch (error) {
        showMediaToast(error, "camera");
      }
    });
  }, [busyAction, isCameraEnabled, localParticipant, runAction, showMediaToast]);

  const toggleScreenShare = React.useCallback(async () => {
    if (busyAction || !screenShareSupported) {
      return;
    }

    runAction("screen", async () => {
      try {
        await toggleScreenShareEnabled(localParticipant, !isScreenShareEnabled);
      } catch (error) {
        showMediaToast(error, "screen_share");
      }
    });
  }, [
    busyAction,
    isScreenShareEnabled,
    localParticipant,
    runAction,
    screenShareSupported,
    showMediaToast,
  ]);

  const switchDevice = React.useCallback(
    async (kind: DeviceSwitchKind, deviceId: string) => {
      if (deviceSwitchBusy) {
        return;
      }

      setDeviceSwitchBusy(kind);
      try {
        await room.switchActiveDevice(kind, deviceId, true);
      } catch (error) {
        showMediaToast(error, "device");
      } finally {
        setDeviceSwitchBusy(null);
      }
    },
    [deviceSwitchBusy, room, showMediaToast],
  );

  const micLabel = translateCallControls(
    t,
    isMicrophoneEnabled ? CALL_CONTROLS_I18N.mute : CALL_CONTROLS_I18N.unmute,
  );
  const cameraLabel = translateCallControls(
    t,
    isCameraEnabled ? CALL_CONTROLS_I18N.cameraOff : CALL_CONTROLS_I18N.cameraOn,
  );
  const screenLabel = translateCallControls(
    t,
    !screenShareSupported
      ? CALL_CONTROLS_I18N.screenShareUnsupported
      : isScreenShareEnabled
        ? CALL_CONTROLS_I18N.screenShareStop
        : CALL_CONTROLS_I18N.screenShareStart,
  );
  const devicesLabel = translateCallControls(t, CALL_CONTROLS_I18N.devices.menu);
  const openChatLabel = translateCallControls(t, CALL_CONTROLS_I18N.openChat);
  const leaveLabel = translateCallControls(t, CALL_CONTROLS_I18N.leave);
  const endForAllLabel = translateCallControls(t, CALL_CONTROLS_I18N.endForAll);

  const mediaBusy =
    busyAction === "mic" || busyAction === "camera" || busyAction === "screen";

  return (
    <TooltipProvider delay={0}>
      <div
        data-testid="call-controls-bar"
        className="flex items-center justify-center gap-2 border-t border-border bg-background/95 px-3 py-2 backdrop-blur supports-backdrop-filter:bg-background/80"
      >
        <ControlIconButton
          label={micLabel}
          pressed={!isMicrophoneEnabled}
          disabled={mediaBusy}
          onClick={() => void toggleMicrophone()}
        >
          {!isMicrophoneEnabled ? (
            <MicOff className="size-4" aria-hidden="true" />
          ) : (
            <Mic className="size-4" aria-hidden="true" />
          )}
        </ControlIconButton>

        <ControlIconButton
          label={cameraLabel}
          pressed={isCameraEnabled}
          disabled={mediaBusy}
          onClick={() => void toggleCamera()}
        >
          {isCameraEnabled ? (
            <Camera className="size-4" aria-hidden="true" />
          ) : (
            <CameraOff className="size-4" aria-hidden="true" />
          )}
        </ControlIconButton>

        <ControlIconButton
          label={screenLabel}
          pressed={isScreenShareEnabled}
          disabled={mediaBusy || !screenShareSupported}
          onClick={() => void toggleScreenShare()}
        >
          {isScreenShareEnabled ? (
            <MonitorX className="size-4" aria-hidden="true" />
          ) : (
            <MonitorUp className="size-4" aria-hidden="true" />
          )}
        </ControlIconButton>

        <DropdownMenu open={devicesOpen} onOpenChange={setDevicesOpen}>
          <Tooltip>
            <TooltipTrigger
              render={
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className={cn(MOBILE_TAP_TARGET_CLASS, "rounded-full")}
                      aria-label={devicesLabel}
                    />
                  }
                >
                  <Settings2 className="size-4" aria-hidden="true" />
                </DropdownMenuTrigger>
              }
            />
            <TooltipContent>{devicesLabel}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent
            data-testid="call-controls-device-menu"
            align="center"
            className="w-72"
          >
            {devicesLoading ? (
              <DropdownMenuGroup>
                <DropdownMenuLabel>
                  {translateCallControls(t, CALL_CONTROLS_I18N.devices.loading)}
                </DropdownMenuLabel>
              </DropdownMenuGroup>
            ) : null}

            <DropdownMenuGroup>
              <DropdownMenuLabel>
                {translateCallControls(t, CALL_CONTROLS_I18N.devices.microphone)}
              </DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={activeMicrophoneId}
                onValueChange={(value) => {
                  if (value) {
                    void switchDevice("audioinput", value);
                  }
                }}
              >
                {microphones.map((device, index) => (
                  <DropdownMenuRadioItem key={device.deviceId} value={device.deviceId}>
                    {formatCallDeviceLabel(device, index, "microphone", t)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuLabel>
                {translateCallControls(t, CALL_CONTROLS_I18N.devices.camera)}
              </DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={activeCameraId}
                onValueChange={(value) => {
                  if (value) {
                    void switchDevice("videoinput", value);
                  }
                }}
              >
                {cameras.map((device, index) => (
                  <DropdownMenuRadioItem key={device.deviceId} value={device.deviceId}>
                    {formatCallDeviceLabel(device, index, "camera", t)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuLabel>
                {translateCallControls(t, CALL_CONTROLS_I18N.devices.speaker)}
              </DropdownMenuLabel>
              {outputSupported ? (
                <DropdownMenuRadioGroup
                  value={activeSpeakerId}
                  onValueChange={(value) => {
                    if (value) {
                      void switchDevice("audiooutput", value);
                    }
                  }}
                >
                  {speakers.map((device, index) => (
                    <DropdownMenuRadioItem key={device.deviceId} value={device.deviceId}>
                      {formatCallDeviceLabel(device, index, "speaker", t)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              ) : (
                <DropdownMenuItem disabled>
                  {translateCallControls(t, CALL_CONTROLS_I18N.devices.unsupported)}
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <ControlIconButton
          label={openChatLabel}
          testId="call-controls-open-chat"
          disabled={busyAction === "openChat"}
          onClick={() => runAction("openChat", onOpenChat)}
        >
          <MessageSquare className="size-4" aria-hidden="true" />
        </ControlIconButton>

        <ControlIconButton
          label={leaveLabel}
          testId="call-controls-leave"
          variant="destructive"
          disabled={busyAction === "leave"}
          onClick={() => runAction("leave", onLeave)}
        >
          <PhoneOff className="size-4" aria-hidden="true" />
        </ControlIconButton>

        {canEndForAll ? (
          <>
            <ControlIconButton
              label={endForAllLabel}
              variant="destructive"
              disabled={busyAction === "endForAll"}
              onClick={() => setEndDialogOpen(true)}
            >
              <Users className="size-4" aria-hidden="true" />
            </ControlIconButton>

            <AlertDialog open={endDialogOpen} onOpenChange={setEndDialogOpen}>
              <AlertDialogContent data-testid="call-controls-end-dialog">
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {translateCallControls(t, CALL_CONTROLS_I18N.endForAllTitle)}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {translateCallControls(t, CALL_CONTROLS_I18N.endForAllDescription)}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={busyAction === "endForAll"}>
                    {translateCallControls(t, CALL_CONTROLS_I18N.endForAllCancel)}
                  </AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    disabled={busyAction === "endForAll"}
                    onClick={() => {
                      setEndDialogOpen(false);
                      runAction("endForAll", onEndForAll);
                    }}
                  >
                    {translateCallControls(t, CALL_CONTROLS_I18N.endForAllConfirm)}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : null}
      </div>
    </TooltipProvider>
  );
}
