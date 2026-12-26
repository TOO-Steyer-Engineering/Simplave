/** @vitest-environment node */
import { describe, expect, it } from "vitest";

import {
  classifyLivekitConnectError,
  mapLivekitConnectionState,
} from "../livekit-connection-state";

describe("livekit-connection-state", () => {
  it("mappt LiveKit-Verbindungszustände auf UI-Zustände", () => {
    expect(mapLivekitConnectionState("connected")).toBe("connected");
    expect(mapLivekitConnectionState("reconnecting")).toBe("reconnecting");
    expect(mapLivekitConnectionState("signalReconnecting")).toBe("reconnecting");
  });

  it("klassifiziert Mikrofon- und Konfigurationsfehler", () => {
    expect(classifyLivekitConnectError(new DOMException("", "NotAllowedError"))).toBe(
      "microphone_denied",
    );
    expect(classifyLivekitConnectError(new Error("livekit_unconfigured"))).toBe(
      "livekit_unconfigured",
    );
  });
});
