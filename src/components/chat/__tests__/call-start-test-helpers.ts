import type { Mock } from "vitest";
import { vi } from "vitest";

export type MockMediaTrack = {
  kind: "audio" | "video";
  stop: Mock;
  enabled: boolean;
  getSettings: () => { deviceId?: string };
};

export type MockMediaStream = {
  getTracks: () => MockMediaTrack[];
  getAudioTracks: () => MockMediaTrack[];
  getVideoTracks: () => MockMediaTrack[];
};

export type MockMediaDevice = {
  deviceId: string;
  kind: MediaDeviceKind;
  label: string;
  groupId: string;
};

export function createMockTrack(
  kind: "audio" | "video",
  deviceId = kind === "audio" ? "mic-default" : "cam-default",
): MockMediaTrack {
  return {
    kind,
    stop: vi.fn(),
    enabled: true,
    getSettings: () => ({ deviceId }),
  };
}

export function createMockStream(tracks: MockMediaTrack[]): MockMediaStream {
  return {
    getTracks: () => tracks,
    getAudioTracks: () => tracks.filter((track) => track.kind === "audio"),
    getVideoTracks: () => tracks.filter((track) => track.kind === "video"),
  };
}

export const callStartTestMessages = {
  "dashboard.internalChat.call.startDialog.title": "Anruf starten",
  "dashboard.internalChat.call.startDialog.description":
    "Prüfen Sie Mikrofon und Kamera, bevor Sie den Anruf starten.",
  "dashboard.internalChat.call.startDialog.members": "{count} Mitglieder werden eingeladen",
  "dashboard.internalChat.call.startDialog.modeAudio": "Nur Audio",
  "dashboard.internalChat.call.startDialog.modeVideo": "Video",
  "dashboard.internalChat.call.startDialog.modeGroupAria": "Anrufmodus wählen",
  "dashboard.internalChat.call.startDialog.cancel": "Abbrechen",
  "dashboard.internalChat.call.startDialog.start": "Anruf starten",
  "dashboard.internalChat.call.startDialog.starting": "Anruf wird gestartet …",
  "dashboard.internalChat.call.startDialog.previewLoading": "Kameravorschau wird geladen …",
  "dashboard.internalChat.call.devices.microphone": "Mikrofon",
  "dashboard.internalChat.call.devices.camera": "Kamera",
  "dashboard.internalChat.call.devices.microphoneFallback": "Mikrofon {index}",
  "dashboard.internalChat.call.devices.cameraFallback": "Kamera {index}",
  "dashboard.internalChat.call.devices.loading": "Geräte werden geladen …",
  "dashboard.internalChat.call.micDenied": "Mikrofon konnte nicht aktiviert werden.",
  "dashboard.internalChat.call.failures.microphoneUnavailable":
    "Kein verfügbares Mikrofon gefunden.",
  "dashboard.internalChat.call.failures.cameraDenied":
    "Kamera konnte nicht aktiviert werden.",
} as const;

export function mockCallStartT(key: string, vars?: Record<string, string | number>): string {
  const template =
    callStartTestMessages[key as keyof typeof callStartTestMessages] ?? key;
  if (!vars) return template;
  return Object.entries(vars).reduce(
    (result, [name, value]) => result.replace(`{${name}}`, String(value)),
    template,
  );
}

export function defaultMockDevices(): MockMediaDevice[] {
  return [
    {
      deviceId: "mic-1",
      kind: "audioinput",
      label: "Built-in Microphone",
      groupId: "g1",
    },
    {
      deviceId: "mic-2",
      kind: "audioinput",
      label: "",
      groupId: "g1",
    },
    {
      deviceId: "cam-1",
      kind: "videoinput",
      label: "Built-in Camera",
      groupId: "g2",
    },
    {
      deviceId: "cam-2",
      kind: "videoinput",
      label: "",
      groupId: "g2",
    },
    {
      deviceId: "speaker-1",
      kind: "audiooutput",
      label: "Built-in Speaker",
      groupId: "g3",
    },
  ];
}
