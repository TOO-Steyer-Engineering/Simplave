export type ChatLivekitUiState =
  | "unconfigured"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "failed";

export type ChatLivekitFailureKind =
  | "livekit_unconfigured"
  | "livekit_unreachable"
  | "microphone_denied"
  | "microphone_unavailable"
  | "connection_failed";

const states: Record<string, ChatLivekitUiState> = {
  connecting: "connecting",
  connected: "connected",
  reconnecting: "reconnecting",
  signalReconnecting: "reconnecting",
  disconnected: "disconnected",
};

const failureI18nKeys: Record<ChatLivekitFailureKind, string> = {
  livekit_unconfigured: "dashboard.internalChat.call.failures.livekitUnconfigured",
  livekit_unreachable: "dashboard.internalChat.call.failures.livekitUnreachable",
  microphone_denied: "dashboard.internalChat.call.micDenied",
  microphone_unavailable: "dashboard.internalChat.call.failures.microphoneUnavailable",
  connection_failed: "dashboard.internalChat.call.failed",
};

export function mapLivekitConnectionState(state: string): ChatLivekitUiState {
  return states[state] ?? "failed";
}

export function classifyLivekitConnectError(error: unknown): ChatLivekitFailureKind {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") return "microphone_denied";
    if (error.name === "NotFoundError" || error.name === "NotReadableError") {
      return "microphone_unavailable";
    }
  }

  if (error instanceof Error) {
    if (error.message === "livekit_unconfigured") return "livekit_unconfigured";
    if (error.message === "livekit_unreachable") return "livekit_unreachable";
  }

  return "connection_failed";
}

export function livekitFailureI18nKey(kind: ChatLivekitFailureKind): string {
  return failureI18nKeys[kind];
}
