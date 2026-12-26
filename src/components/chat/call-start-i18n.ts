import { interpolateMessage } from "@/i18n/interpolate";

export const CALL_START_I18N = {
  title: "dashboard.internalChat.call.startDialog.title",
  description: "dashboard.internalChat.call.startDialog.description",
  members: "dashboard.internalChat.call.startDialog.members",
  modeAudio: "dashboard.internalChat.call.startDialog.modeAudio",
  modeVideo: "dashboard.internalChat.call.startDialog.modeVideo",
  modeGroupAria: "dashboard.internalChat.call.startDialog.modeGroupAria",
  cancel: "dashboard.internalChat.call.startDialog.cancel",
  start: "dashboard.internalChat.call.startDialog.start",
  starting: "dashboard.internalChat.call.startDialog.starting",
  previewLoading: "dashboard.internalChat.call.startDialog.previewLoading",
  devices: {
    microphone: "dashboard.internalChat.call.devices.microphone",
    camera: "dashboard.internalChat.call.devices.camera",
    microphoneFallback: "dashboard.internalChat.call.devices.microphoneFallback",
    cameraFallback: "dashboard.internalChat.call.devices.cameraFallback",
    loading: "dashboard.internalChat.call.devices.loading",
  },
  micDenied: "dashboard.internalChat.call.micDenied",
  microphoneUnavailable: "dashboard.internalChat.call.failures.microphoneUnavailable",
  cameraDenied: "dashboard.internalChat.call.failures.cameraDenied",
} as const;

const FALLBACKS: Record<string, string> = {
  [CALL_START_I18N.title]: "Anruf starten",
  [CALL_START_I18N.description]:
    "Prüfen Sie Mikrofon und Kamera, bevor Sie den Anruf starten.",
  [CALL_START_I18N.members]: "{count} Mitglieder werden eingeladen",
  [CALL_START_I18N.modeAudio]: "Nur Audio",
  [CALL_START_I18N.modeVideo]: "Video",
  [CALL_START_I18N.modeGroupAria]: "Anrufmodus wählen",
  [CALL_START_I18N.cancel]: "Abbrechen",
  [CALL_START_I18N.start]: "Anruf starten",
  [CALL_START_I18N.starting]: "Anruf wird gestartet …",
  [CALL_START_I18N.previewLoading]: "Kameravorschau wird geladen …",
  [CALL_START_I18N.devices.microphone]: "Mikrofon",
  [CALL_START_I18N.devices.camera]: "Kamera",
  [CALL_START_I18N.devices.microphoneFallback]: "Mikrofon {index}",
  [CALL_START_I18N.devices.cameraFallback]: "Kamera {index}",
  [CALL_START_I18N.devices.loading]: "Geräte werden geladen …",
  [CALL_START_I18N.micDenied]: "Mikrofon konnte nicht aktiviert werden.",
  [CALL_START_I18N.microphoneUnavailable]: "Kein verfügbares Mikrofon gefunden.",
  [CALL_START_I18N.cameraDenied]: "Kamera konnte nicht aktiviert werden.",
};

export function translateCallStart(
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
