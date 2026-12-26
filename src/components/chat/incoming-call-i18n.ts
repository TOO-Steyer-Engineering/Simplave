import { interpolateMessage } from "@/i18n/interpolate";

import type { ChatCall, ChatCallMediaMode, ChatCallParticipant } from "@/lib/chat/chat-call-types";

export const INCOMING_CALL_I18N = {
  aria: "dashboard.internalChat.call.incomingAria",
  join: "dashboard.internalChat.call.incomingOverlay.join",
  decline: "dashboard.internalChat.call.incomingOverlay.decline",
  initiator: "dashboard.internalChat.call.incomingOverlay.initiator",
  invitedCount: "dashboard.internalChat.call.incomingOverlay.invitedCount",
  mediaAudio: "dashboard.internalChat.call.incomingOverlay.mediaAudio",
  mediaVideo: "dashboard.internalChat.call.incomingOverlay.mediaVideo",
  mediaAudioAria: "dashboard.internalChat.call.incomingOverlay.mediaAudioAria",
  mediaVideoAria: "dashboard.internalChat.call.incomingOverlay.mediaVideoAria",
  unknownInitiator: "dashboard.internalChat.call.incomingOverlay.unknownInitiator",
  unknownRoom: "dashboard.internalChat.call.incomingOverlay.unknownRoom",
} as const;

const FALLBACKS: Record<string, string> = {
  [INCOMING_CALL_I18N.aria]: "Eingehender Anruf",
  [INCOMING_CALL_I18N.join]: "Beitreten",
  [INCOMING_CALL_I18N.decline]: "Ablehnen",
  [INCOMING_CALL_I18N.initiator]: "{name} lädt ein",
  [INCOMING_CALL_I18N.invitedCount]: "{count} eingeladen",
  [INCOMING_CALL_I18N.mediaAudio]: "Audio",
  [INCOMING_CALL_I18N.mediaVideo]: "Video",
  [INCOMING_CALL_I18N.mediaAudioAria]: "Audioanruf",
  [INCOMING_CALL_I18N.mediaVideoAria]: "Videoanruf",
  [INCOMING_CALL_I18N.unknownInitiator]: "Unbekannt",
  [INCOMING_CALL_I18N.unknownRoom]: "Gruppenchat",
};

export function translateIncomingCall(
  t: (key: string, vars?: Record<string, string | number>) => string,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const translated = t(key, vars);
  if (translated !== key) {
    return translated;
  }

  const fallback = FALLBACKS[key];
  if (!fallback) {
    return key;
  }

  return vars ? interpolateMessage(fallback, vars) : fallback;
}

export function resolveInitiatorName(
  call: ChatCall,
  unknownLabel: string,
): string {
  const name = call.initiatorName?.trim() || call.callerName?.trim();
  return name || unknownLabel;
}

export function resolveRoomKind(call: ChatCall): "dm" | "group" {
  return call.roomKind === "group" ? "group" : "dm";
}

export function resolveRoomHeading(
  call: ChatCall,
  initiatorName: string,
  unknownRoomLabel: string,
): string {
  if (resolveRoomKind(call) === "group") {
    const title = call.roomTitle?.trim();
    return title || unknownRoomLabel;
  }

  return initiatorName;
}

export function countInvitedParticipants(
  participants: ChatCallParticipant[] | undefined,
): number {
  if (!Array.isArray(participants)) {
    return 0;
  }

  return participants.filter((participant) => participant.state === "invited").length;
}

export function resolveMediaMode(call: ChatCall): ChatCallMediaMode {
  return call.mediaMode === "video" ? "video" : "audio";
}
