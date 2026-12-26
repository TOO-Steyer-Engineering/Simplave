"use client";

import * as React from "react";
import { Mic, Phone, PhoneOff, Video } from "lucide-react";

import type { ChatCall } from "@/lib/chat/chat-call-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useT } from "@/i18n/useT";
import { formDialogFooterClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";

import {
  countInvitedParticipants,
  INCOMING_CALL_I18N,
  resolveInitiatorName,
  resolveMediaMode,
  resolveRoomHeading,
  resolveRoomKind,
  translateIncomingCall,
} from "./incoming-call-i18n";

export type IncomingCallHandler = (callId: string) => void | Promise<void>;

type IncomingCallOverlayProps = {
  call: ChatCall;
  onJoin?: IncomingCallHandler;
  onDecline?: IncomingCallHandler;
  /** @deprecated Use `onJoin` until P2.10 migrates callers. */
  onAccept?: IncomingCallHandler;
  /** @deprecated Use `onDecline` until P2.10 migrates callers. */
  onReject?: IncomingCallHandler;
};

type BusyAction = "join" | "decline";

export function IncomingCallOverlay({
  call,
  onJoin,
  onDecline,
  onAccept,
  onReject,
}: IncomingCallOverlayProps) {
  const t = useT();
  const [busyAction, setBusyAction] = React.useState<BusyAction | null>(null);
  const joinHandler = onJoin ?? onAccept;
  const declineHandler = onDecline ?? onReject;

  const unknownInitiator = translateIncomingCall(t, INCOMING_CALL_I18N.unknownInitiator);
  const unknownRoom = translateIncomingCall(t, INCOMING_CALL_I18N.unknownRoom);
  const initiatorName = resolveInitiatorName(call, unknownInitiator);
  const roomHeading = resolveRoomHeading(call, initiatorName, unknownRoom);
  const roomKind = resolveRoomKind(call);
  const mediaMode = resolveMediaMode(call);
  const invitedCount = countInvitedParticipants(call.participants);
  const isVideo = mediaMode === "video";
  const mediaLabel = translateIncomingCall(
    t,
    isVideo ? INCOMING_CALL_I18N.mediaVideo : INCOMING_CALL_I18N.mediaAudio,
  );
  const mediaAria = translateIncomingCall(
    t,
    isVideo ? INCOMING_CALL_I18N.mediaVideoAria : INCOMING_CALL_I18N.mediaAudioAria,
  );
  const joinLabel = translateIncomingCall(t, INCOMING_CALL_I18N.join);
  const declineLabel = translateIncomingCall(t, INCOMING_CALL_I18N.decline);
  const incomingAria = translateIncomingCall(t, INCOMING_CALL_I18N.aria);
  const initiatorLine =
    roomKind === "group"
      ? translateIncomingCall(t, INCOMING_CALL_I18N.initiator, { name: initiatorName })
      : null;
  const invitedLine =
    roomKind === "group"
      ? translateIncomingCall(t, INCOMING_CALL_I18N.invitedCount, { count: invitedCount })
      : null;

  const runAction = React.useCallback(
    (action: BusyAction, handler: IncomingCallHandler | undefined) => {
      if (busyAction || !handler) {
        return;
      }

      setBusyAction(action);
      try {
        const result = handler(call.callId);
        void Promise.resolve(result)
          .catch(() => undefined)
          .finally(() => {
            setBusyAction(null);
          });
      } catch {
        setBusyAction(null);
      }
    },
    [busyAction, call.callId],
  );

  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent
        data-testid="incoming-call-overlay"
        showCloseButton={false}
        showFullscreenButton={false}
        mobileLayout="centered"
        className="max-w-sm"
        aria-modal="true"
      >
        <DialogHeader className="items-center text-center">
          <Badge
            variant="secondary"
            aria-label={mediaAria}
            data-testid="incoming-call-media-badge"
          >
            {isVideo ? (
              <Video className="size-3" aria-hidden="true" />
            ) : (
              <Mic className="size-3" aria-hidden="true" />
            )}
            {mediaLabel}
          </Badge>
          <DialogTitle className="pt-2">{roomHeading}</DialogTitle>
          {initiatorLine ? (
            <DialogDescription data-testid="incoming-call-initiator">
              {initiatorLine}
            </DialogDescription>
          ) : (
            <DialogDescription className="sr-only">{incomingAria}</DialogDescription>
          )}
          {invitedLine ? (
            <p
              className="text-sm text-muted-foreground"
              data-testid="incoming-call-invited-count"
            >
              {invitedLine}
            </p>
          ) : null}
        </DialogHeader>
        <DialogFooter className={cn("gap-3 sm:justify-center", formDialogFooterClass)}>
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            disabled={busyAction !== null}
            onClick={() => runAction("decline", declineHandler)}
          >
            <PhoneOff className="mr-2 size-4" aria-hidden="true" />
            {declineLabel}
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={busyAction !== null}
            onClick={() => runAction("join", joinHandler)}
          >
            <Phone className="mr-2 size-4" aria-hidden="true" />
            {joinLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
