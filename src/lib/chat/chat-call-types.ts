export type ChatCallMediaMode = "audio" | "video";

export type ChatCallStatus = "ringing" | "active" | "ended" | "failed";

/** Legacy 1:1-Statuswerte bis Task 2 die DB normalisiert. */
export type ChatCallLegacyStatus = "missed" | "rejected";

export type ChatCallStatusAny = ChatCallStatus | ChatCallLegacyStatus;

export type ChatCallParticipantState =
  | "invited"
  | "joined"
  | "declined"
  | "left"
  | "missed";

export type ChatCallParticipant = {
  userId: string;
  displayName: string;
  state: ChatCallParticipantState;
  invitedAt: string;
  joinedAt: string | null;
  leftAt: string | null;
  lastSeenAt: string | null;
};

export type ChatCallDeviceSelection = {
  microphoneDeviceId: string | null;
  cameraDeviceId: string | null;
};

/**
 * Legacy 1:1 caller/callee mirror fields derived from `initiatedBy` and participants.
 * @deprecated Removal Task P2.4/P2.7 — use `initiatedBy`, `initiatorName`, and `participants`.
 */
export type ChatCallLegacyFields = {
  callerId: string;
  calleeId: string;
  callerName: string;
  calleeName: string;
};

export type ChatCallGroupFields = {
  roomKind: "dm" | "group";
  roomTitle: string | null;
  initiatedBy: string;
  initiatorName: string;
  mediaMode: ChatCallMediaMode;
  participants: ChatCallParticipant[];
};

type ChatCallCore = {
  callId: string;
  roomId: string;
  livekitRoom: string;
  status: ChatCallStatus;
  startedAt: string | null;
  endedAt: string | null;
  endedReason: string | null;
  createdAt: string;
};

/**
 * Group fields stay optional on the type until P2.4/P2.7 migrate actions and UI;
 * `mapChatCall` always sets them fully.
 */
export type ChatCall = ChatCallCore & ChatCallLegacyFields & Partial<ChatCallGroupFields>;
