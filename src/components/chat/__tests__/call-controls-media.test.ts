/** @vitest-environment jsdom */

import { describe, expect, it, vi } from "vitest";

import { CALL_CONTROLS_I18N, translateCallControls } from "../call-controls-i18n";
import {
  resolveCallControlsToastMessage,
  supportsScreenSharing,
  toggleScreenShareEnabled,
} from "../call-controls-media";

describe("call-controls-media", () => {
  const t = (key: string) => key;

  it("liefert deutsche Toast-Fallbacks statt Rohschlüssel", () => {
    expect(
      resolveCallControlsToastMessage(
        (key) => key,
        new DOMException("denied", "NotAllowedError"),
        "camera",
      ),
    ).toBe(translateCallControls(t, CALL_CONTROLS_I18N.failures.cameraDenied));

    expect(
      resolveCallControlsToastMessage(
        (key) => key,
        new DOMException("abort", "AbortError"),
        "screen_share",
      ),
    ).toBe(translateCallControls(t, CALL_CONTROLS_I18N.failures.screenShareCancelled));

    expect(
      resolveCallControlsToastMessage(
        (key) => key,
        new DOMException("denied", "NotAllowedError"),
        "microphone",
      ),
    ).toBe(translateCallControls(t, CALL_CONTROLS_I18N.failures.micDenied));

    expect(
      resolveCallControlsToastMessage(
        (key) => key,
        new DOMException("missing", "NotFoundError"),
        "microphone",
      ),
    ).toBe(translateCallControls(t, CALL_CONTROLS_I18N.failures.microphoneUnavailable));
  });

  it("setzt bei Re-enable mit stale true zuerst false und dann true", async () => {
    const setScreenShareEnabled = vi.fn(async (enabled: boolean) => {
      participant.isScreenShareEnabled = enabled;
    });
    const participant = {
      isScreenShareEnabled: true,
      setScreenShareEnabled,
    };

    await toggleScreenShareEnabled(participant, true);

    expect(setScreenShareEnabled).toHaveBeenNthCalledWith(1, false);
    expect(setScreenShareEnabled).toHaveBeenNthCalledWith(2, true);
  });

  it("erkennt fehlende getDisplayMedia-Unterstützung", () => {
    const original = navigator.mediaDevices;
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getDisplayMedia: undefined },
    });
    expect(supportsScreenSharing()).toBe(false);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: original,
    });
  });
});
