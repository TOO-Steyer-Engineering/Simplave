import {
  type ChatLivekitFailureKind,
  type ChatLivekitUiState,
  classifyLivekitConnectError,
  livekitFailureI18nKey,
  mapLivekitConnectionState,
} from "@/lib/chat/livekit-connection-state";

export type {
  ChatLivekitFailureKind,
  ChatLivekitUiState,
};

export {
  classifyLivekitConnectError,
  livekitFailureI18nKey,
  mapLivekitConnectionState,
};

export type ChatCallMediaIssueKind =
  | "camera_denied"
  | "screen_share_cancelled"
  | "device_removed";

export type ChatCallJoinIssueKind = "call_full";

export type ChatCallServerIssueKind = "server_unavailable";

export type ChatCallUiIssueKind =
  | ChatCallMediaIssueKind
  | ChatCallJoinIssueKind
  | ChatCallServerIssueKind;

export type CallUiConnectionState = ChatLivekitUiState | ChatCallUiIssueKind;

export type CallAudioFailureContext = {
  livekitState: ChatLivekitUiState;
  failureKind?: ChatLivekitFailureKind | null;
  issue?: ChatCallUiIssueKind | null;
};

const nonTerminalMediaIssues = new Set<ChatCallMediaIssueKind>([
  "camera_denied",
  "screen_share_cancelled",
  "device_removed",
]);

const mediaIssueI18nKeys: Record<ChatCallMediaIssueKind, string> = {
  camera_denied: "dashboard.internalChat.call.failures.cameraDenied",
  screen_share_cancelled: "dashboard.internalChat.call.failures.screenShareCancelled",
  device_removed: "dashboard.internalChat.call.failures.deviceRemoved",
};

const joinIssueI18nKeys: Record<ChatCallJoinIssueKind, string> = {
  call_full: "dashboard.internalChat.call.failures.callFull",
};

const serverIssueI18nKeys: Record<ChatCallServerIssueKind, string> = {
  server_unavailable: "dashboard.internalChat.call.failures.serverUnavailable",
};

export function isNonTerminalMediaIssue(
  issue: ChatCallUiIssueKind,
): issue is ChatCallMediaIssueKind {
  return nonTerminalMediaIssues.has(issue as ChatCallMediaIssueKind);
}

export function classifyCallMediaError(
  error: unknown,
  media: "camera" | "screen_share" | "device",
): ChatCallMediaIssueKind | null {
  if (!(error instanceof DOMException)) return null;

  if (media === "camera" && error.name === "NotAllowedError") {
    return "camera_denied";
  }

  if (media === "screen_share") {
    if (error.name === "NotAllowedError" || error.name === "AbortError") {
      return "screen_share_cancelled";
    }
  }

  if (
    media === "device" &&
    (error.name === "NotFoundError" || error.name === "NotReadableError")
  ) {
    return "device_removed";
  }

  return null;
}

export function classifyCallServerError(error: unknown): ChatCallServerIssueKind | null {
  if (error instanceof Error) {
    if (error.message === "livekit_unreachable" || error.message === "livekit_unconfigured") {
      return "server_unavailable";
    }
  }

  return null;
}

export function callIssueI18nKey(issue: ChatCallUiIssueKind): string {
  if (isNonTerminalMediaIssue(issue)) {
    return mediaIssueI18nKeys[issue];
  }

  if (issue === "call_full") {
    return joinIssueI18nKeys.call_full;
  }

  return serverIssueI18nKeys.server_unavailable;
}

export function isNonTerminalJoinIssue(
  issue: ChatCallUiIssueKind,
): issue is ChatCallJoinIssueKind {
  return issue === "call_full";
}

export function isTerminalAudioFailure(context: CallAudioFailureContext): boolean {
  if (context.issue && isNonTerminalMediaIssue(context.issue)) {
    return false;
  }

  if (context.issue && isNonTerminalJoinIssue(context.issue)) {
    return false;
  }

  if (context.issue === "server_unavailable") {
    return true;
  }

  if (context.failureKind) {
    return true;
  }

  return context.livekitState === "failed" || context.livekitState === "disconnected";
}
