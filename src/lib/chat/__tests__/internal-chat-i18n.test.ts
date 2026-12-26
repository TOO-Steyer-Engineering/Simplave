import { describe, expect, it } from "vitest";

import { createTranslator } from "@/i18n/server";
import de from "@/i18n/messages/de";
import en from "@/i18n/messages/en";
import es from "@/i18n/messages/es";
import fr from "@/i18n/messages/fr";
import itMessages from "@/i18n/messages/it";
import nl from "@/i18n/messages/nl";
import pl from "@/i18n/messages/pl";
import ru from "@/i18n/messages/ru";

const locales = { de, en, es, fr, it: itMessages, nl, pl, ru };
const requiredCallPaths = [
  "call",
  "ringing",
  "connected",
  "accept",
  "reject",
  "hangup",
  "mute",
  "unmute",
  "startAudio",
  "audio",
  "video",
  "audioAria",
  "videoAria",
  "busy",
  "missed",
  "failed",
  "micDenied",
  "openAria",
  "incomingAria",
  "connection.connecting",
  "connection.connected",
  "connection.reconnecting",
  "connection.failed",
  "failures.livekitUnconfigured",
  "failures.livekitUnreachable",
  "failures.microphoneUnavailable",
  "failures.cameraDenied",
  "failures.screenShareCancelled",
  "failures.deviceRemoved",
  "failures.callFull",
  "failures.serverUnavailable",
  "startDialog.title",
  "startDialog.description",
  "startDialog.members",
  "startDialog.modeAudio",
  "startDialog.modeVideo",
  "startDialog.modeGroupAria",
  "startDialog.cancel",
  "startDialog.start",
  "startDialog.starting",
  "startDialog.previewLoading",
  "devices.microphone",
  "devices.camera",
  "devices.microphoneFallback",
  "devices.cameraFallback",
  "devices.loading",
  "incomingOverlay.join",
  "incomingOverlay.decline",
  "incomingOverlay.initiator",
  "incomingOverlay.invitedCount",
  "incomingOverlay.mediaAudio",
  "incomingOverlay.mediaVideo",
  "incomingOverlay.mediaAudioAria",
  "incomingOverlay.mediaVideoAria",
  "incomingOverlay.unknownInitiator",
  "incomingOverlay.unknownRoom",
  "stage.aria",
  "stage.screenShareAria",
  "stage.screenShare",
  "stage.local",
  "stage.cameraOff",
  "stage.microphoneMuted",
  "stage.speaking",
  "controls.mute",
  "controls.unmute",
  "controls.cameraOn",
  "controls.cameraOff",
  "controls.screenShareStart",
  "controls.screenShareStop",
  "controls.devices.label",
  "controls.devices.menu",
  "controls.openChat",
  "controls.leave",
  "controls.endForAll",
  "controls.endForAllTitle",
  "controls.endForAllDescription",
  "controls.endForAllConfirm",
  "controls.endForAllCancel",
  "controls.screenShareUnsupported",
  "controls.devices.microphone",
  "controls.devices.camera",
  "controls.devices.speaker",
  "controls.devices.microphoneFallback",
  "controls.devices.cameraFallback",
  "controls.devices.speakerFallback",
  "controls.devices.unsupported",
  "controls.devices.switchFailed",
  "controls.devices.loading",
  "events.ended",
  "events.missed",
  "events.rejected",
  "events.failed",
] as const;

function flattenPaths(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object") return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return child && typeof child === "object" ? flattenPaths(child, path) : [path];
  });
}

describe("internal chat i18n", () => {
  it.each(Object.entries(locales))(
    "stellt jeden produktiv konsumierten Call-Pfad in %s bereit",
    (locale, messages) => {
      const t = createTranslator(messages);

      for (const path of requiredCallPaths) {
        const key = `dashboard.internalChat.call.${path}`;
        const value = t(key, { count: 3, index: 1, name: "Alex" });
        expect(value.trim(), `${locale}:${path}`).not.toBe("");
        expect(value, `${locale}:${path}`).not.toBe(key);
      }
    },
  );

  it("hält die Call-Struktur in allen acht Locales identisch", () => {
    const expected = flattenPaths(de.dashboard.internalChat.call).sort();
    for (const [locale, messages] of Object.entries(locales)) {
      expect(flattenPaths(messages.dashboard.internalChat.call).sort(), locale).toEqual(expected);
    }
  });
});
