import {
  callIssueI18nKey,
  classifyCallMediaError,
  classifyLivekitConnectError,
  livekitFailureI18nKey,
} from "@/lib/chat/call-connection-state";

import { CALL_CONTROLS_I18N, translateCallControls } from "./call-controls-i18n";

export type CallControlsMediaKind = "microphone" | "camera" | "screen_share" | "device";

export function supportsScreenSharing(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }

  return typeof navigator.mediaDevices?.getDisplayMedia === "function";
}

export function resolveCallControlsToastMessage(
  t: (key: string, vars?: Record<string, string | number>) => string,
  error: unknown,
  media: CallControlsMediaKind,
): string | null {
  if (media === "microphone") {
    const failureKind = classifyLivekitConnectError(error);
    return translateCallControls(t, livekitFailureI18nKey(failureKind));
  }

  const classifiedMedia =
    media === "screen_share" ? "screen_share" : media === "camera" ? "camera" : "device";
  const issue = classifyCallMediaError(error, classifiedMedia);
  if (issue) {
    return translateCallControls(t, callIssueI18nKey(issue));
  }

  if (media === "device") {
    return translateCallControls(t, CALL_CONTROLS_I18N.devices.switchFailed);
  }

  return null;
}

export async function toggleScreenShareEnabled(
  localParticipant: {
    isScreenShareEnabled: boolean;
    setScreenShareEnabled(enabled: boolean): Promise<unknown>;
  },
  targetEnabled: boolean,
): Promise<void> {
  if (targetEnabled && localParticipant.isScreenShareEnabled) {
    await localParticipant.setScreenShareEnabled(false);
  }

  await localParticipant.setScreenShareEnabled(targetEnabled);
}
