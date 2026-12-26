import { interpolateMessage } from "@/i18n/interpolate";

import type { ChatCall } from "@/lib/chat/chat-call-types";

export const CALL_CONTROLS_I18N = {
  mute: "dashboard.internalChat.call.controls.mute",
  unmute: "dashboard.internalChat.call.controls.unmute",
  cameraOn: "dashboard.internalChat.call.controls.cameraOn",
  cameraOff: "dashboard.internalChat.call.controls.cameraOff",
  screenShareStart: "dashboard.internalChat.call.controls.screenShareStart",
  screenShareStop: "dashboard.internalChat.call.controls.screenShareStop",
  devices: {
    label: "dashboard.internalChat.call.controls.devices.label",
    menu: "dashboard.internalChat.call.controls.devices.menu",
    microphone: "dashboard.internalChat.call.controls.devices.microphone",
    camera: "dashboard.internalChat.call.controls.devices.camera",
    speaker: "dashboard.internalChat.call.controls.devices.speaker",
    microphoneFallback: "dashboard.internalChat.call.controls.devices.microphoneFallback",
    cameraFallback: "dashboard.internalChat.call.controls.devices.cameraFallback",
    speakerFallback: "dashboard.internalChat.call.controls.devices.speakerFallback",
    unsupported: "dashboard.internalChat.call.controls.devices.unsupported",
    switchFailed: "dashboard.internalChat.call.controls.devices.switchFailed",
    loading: "dashboard.internalChat.call.controls.devices.loading",
  },
  openChat: "dashboard.internalChat.call.controls.openChat",
  leave: "dashboard.internalChat.call.controls.leave",
  endForAll: "dashboard.internalChat.call.controls.endForAll",
  endForAllTitle: "dashboard.internalChat.call.controls.endForAllTitle",
  endForAllDescription: "dashboard.internalChat.call.controls.endForAllDescription",
  endForAllConfirm: "dashboard.internalChat.call.controls.endForAllConfirm",
  endForAllCancel: "dashboard.internalChat.call.controls.endForAllCancel",
  screenShareUnsupported: "dashboard.internalChat.call.controls.screenShareUnsupported",
  failures: {
    cameraDenied: "dashboard.internalChat.call.failures.cameraDenied",
    screenShareCancelled: "dashboard.internalChat.call.failures.screenShareCancelled",
    deviceRemoved: "dashboard.internalChat.call.failures.deviceRemoved",
    micDenied: "dashboard.internalChat.call.micDenied",
    microphoneUnavailable: "dashboard.internalChat.call.failures.microphoneUnavailable",
    livekitUnconfigured: "dashboard.internalChat.call.failures.livekitUnconfigured",
    livekitUnreachable: "dashboard.internalChat.call.failures.livekitUnreachable",
    connectionFailed: "dashboard.internalChat.call.failed",
    serverUnavailable: "dashboard.internalChat.call.failures.serverUnavailable",
  },
} as const;

const FALLBACKS: Record<string, string> = {
  [CALL_CONTROLS_I18N.mute]: "Stumm",
  [CALL_CONTROLS_I18N.unmute]: "Stumm aus",
  [CALL_CONTROLS_I18N.cameraOn]: "Kamera einschalten",
  [CALL_CONTROLS_I18N.cameraOff]: "Kamera ausschalten",
  [CALL_CONTROLS_I18N.screenShareStart]: "Bildschirm teilen",
  [CALL_CONTROLS_I18N.screenShareStop]: "Freigabe beenden",
  [CALL_CONTROLS_I18N.devices.label]: "Geräte",
  [CALL_CONTROLS_I18N.devices.menu]: "Audio- und Video-Geräte wählen",
  [CALL_CONTROLS_I18N.openChat]: "Chat öffnen",
  [CALL_CONTROLS_I18N.leave]: "Anruf verlassen",
  [CALL_CONTROLS_I18N.endForAll]: "Für alle beenden",
  [CALL_CONTROLS_I18N.endForAllTitle]: "Anruf für alle beenden?",
  [CALL_CONTROLS_I18N.endForAllDescription]:
    "Der Anruf wird für alle Teilnehmer beendet. Diese Aktion kann nicht rückgängig gemacht werden.",
  [CALL_CONTROLS_I18N.endForAllConfirm]: "Für alle beenden",
  [CALL_CONTROLS_I18N.endForAllCancel]: "Abbrechen",
  [CALL_CONTROLS_I18N.devices.microphone]: "Mikrofon",
  [CALL_CONTROLS_I18N.devices.camera]: "Kamera",
  [CALL_CONTROLS_I18N.devices.speaker]: "Lautsprecher",
  [CALL_CONTROLS_I18N.devices.microphoneFallback]: "Mikrofon {index}",
  [CALL_CONTROLS_I18N.devices.cameraFallback]: "Kamera {index}",
  [CALL_CONTROLS_I18N.devices.speakerFallback]: "Lautsprecher {index}",
  [CALL_CONTROLS_I18N.devices.unsupported]:
    "Lautsprecherwahl wird in diesem Browser nicht unterstützt.",
  [CALL_CONTROLS_I18N.devices.switchFailed]: "Gerät konnte nicht gewechselt werden.",
  [CALL_CONTROLS_I18N.devices.loading]: "Geräte werden geladen …",
  [CALL_CONTROLS_I18N.screenShareUnsupported]:
    "Bildschirmfreigabe wird in diesem Browser nicht unterstützt.",
  [CALL_CONTROLS_I18N.failures.cameraDenied]: "Kamera konnte nicht aktiviert werden.",
  [CALL_CONTROLS_I18N.failures.screenShareCancelled]: "Bildschirmfreigabe wurde abgebrochen.",
  [CALL_CONTROLS_I18N.failures.deviceRemoved]: "Das ausgewählte Gerät ist nicht mehr verfügbar.",
  [CALL_CONTROLS_I18N.failures.micDenied]: "Mikrofon konnte nicht aktiviert werden.",
  [CALL_CONTROLS_I18N.failures.microphoneUnavailable]: "Kein verfügbares Mikrofon gefunden.",
  [CALL_CONTROLS_I18N.failures.livekitUnconfigured]:
    "Sprachanrufe sind noch nicht konfiguriert.",
  [CALL_CONTROLS_I18N.failures.livekitUnreachable]:
    "Der Anrufdienst ist derzeit nicht erreichbar.",
  [CALL_CONTROLS_I18N.failures.connectionFailed]: "Fehler",
  [CALL_CONTROLS_I18N.failures.serverUnavailable]:
    "Der Anrufdienst ist derzeit nicht erreichbar.",
};

export function translateCallControls(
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

/**
 * Runtime `initiatedBy` with legacy `callerId` fallback until Task P2.10/P2.11
 * migrate all callers to group-call fields.
 */
export function resolveCallInitiatorId(call: ChatCall): string | null {
  const initiatedBy = call.initiatedBy?.trim();
  if (initiatedBy) {
    return initiatedBy;
  }

  const callerId = call.callerId?.trim();
  return callerId || null;
}

export function isCallInitiator(call: ChatCall, currentUserId: string): boolean {
  const initiatorId = resolveCallInitiatorId(call);
  return initiatorId !== null && initiatorId === currentUserId;
}

export type CallDeviceLabelKind = "microphone" | "camera" | "speaker";

export function formatCallDeviceLabel(
  device: MediaDeviceInfo,
  index: number,
  kind: CallDeviceLabelKind,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  if (device.label.trim()) {
    return device.label;
  }

  const fallbackKey =
    kind === "microphone"
      ? CALL_CONTROLS_I18N.devices.microphoneFallback
      : kind === "camera"
        ? CALL_CONTROLS_I18N.devices.cameraFallback
        : CALL_CONTROLS_I18N.devices.speakerFallback;

  return translateCallControls(t, fallbackKey, { index: index + 1 });
}
