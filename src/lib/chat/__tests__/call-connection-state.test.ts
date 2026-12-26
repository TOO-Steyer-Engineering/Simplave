/** @vitest-environment node */
import { describe, expect, it } from "vitest";

import {
  classifyCallMediaError,
  classifyCallServerError,
  isNonTerminalMediaIssue,
  isTerminalAudioFailure,
  mapLivekitConnectionState,
} from "../call-connection-state";
import { classifyLivekitConnectError } from "../livekit-connection-state";

describe("call-connection-state adapter", () => {
  it("delegiert LiveKit-Verbindungszustände an P1 ohne zweite Map", () => {
    expect(mapLivekitConnectionState("connected")).toBe("connected");
    expect(mapLivekitConnectionState("signalReconnecting")).toBe("reconnecting");
  });

  it("klassifiziert Kamera-, Screen-Share- und Geräte-Probleme separat", () => {
    expect(classifyCallMediaError(new DOMException("", "NotAllowedError"), "camera")).toBe(
      "camera_denied",
    );
    expect(classifyCallMediaError(new DOMException("", "AbortError"), "screen_share")).toBe(
      "screen_share_cancelled",
    );
    expect(classifyCallMediaError(new DOMException("", "NotFoundError"), "device")).toBe(
      "device_removed",
    );
  });

  it("behandelt Medien-Probleme als nicht-terminal für Audio", () => {
    for (const issue of ["camera_denied", "screen_share_cancelled", "device_removed"] as const) {
      expect(isNonTerminalMediaIssue(issue)).toBe(true);
      expect(isTerminalAudioFailure({ livekitState: "connected", issue })).toBe(false);
    }
  });

  it("behält P1-Mikrofonfehler als terminal", () => {
    const failure = classifyLivekitConnectError(new DOMException("", "NotAllowedError"));
    expect(isTerminalAudioFailure({ livekitState: "failed", failureKind: failure })).toBe(true);
  });

  it("klassifiziert Server-Probleme und hält sie pre-call terminal", () => {
    expect(classifyCallServerError(new Error("livekit_unreachable"))).toBe("server_unavailable");
    expect(
      isTerminalAudioFailure({
        livekitState: "failed",
        issue: classifyCallServerError(new Error("livekit_unreachable")),
      }),
    ).toBe(true);
  });

  it("behandelt call_full als Join-Fehler ohne terminalen Audioabbruch", () => {
    expect(
      isTerminalAudioFailure({
        livekitState: "connected",
        issue: "call_full",
      }),
    ).toBe(false);
  });
});
