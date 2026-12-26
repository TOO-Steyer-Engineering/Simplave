import type {
  ChatCall,
  ChatCallParticipant,
  ChatCallStatusAny,
} from "@/lib/chat/chat-call-types";

export type {
  ChatCallStatus,
  ChatCallStatusAny,
} from "@/lib/chat/chat-call-types";

export const CHAT_CALL_RING_TIMEOUT_MS = 30_000;
export const CHAT_CALL_INCOMING_POLL_MS = 2000;
export const CHAT_CALL_MAX_JOINED = 16;
export const CHAT_CALL_HEARTBEAT_MS = 15_000;

export type ChatCallEventBody = "ended" | "missed" | "rejected" | "failed";

export function isBusyStatus(status: ChatCallStatusAny): boolean {
  return status === "ringing" || status === "active";
}

export function isTerminalStatus(status: ChatCallStatusAny): status is ChatCallEventBody {
  return status === "ended" || status === "missed" || status === "rejected" || status === "failed";
}

export function ringTimedOut(createdAtIso: string, nowMs: number): boolean {
  return nowMs - Date.parse(createdAtIso) >= CHAT_CALL_RING_TIMEOUT_MS;
}

export function callEventBody(status: ChatCallStatusAny): ChatCallEventBody | null {
  if (!isTerminalStatus(status)) return null;
  return status;
}

export function livekitRoomName(callId: string): string {
  return `easyerp-call-${callId}`;
}

export function joinedCount(items: ChatCallParticipant[]): number {
  return items.filter((participant) => participant.state === "joined").length;
}

export function canJoinCall(call: ChatCall, userId: string): boolean {
  if (call.status !== "ringing" && call.status !== "active") return false;

  const participants = call.participants ?? [];
  if (joinedCount(participants) >= CHAT_CALL_MAX_JOINED) return false;

  const participant = participants.find((entry) => entry.userId === userId);
  return participant?.state === "invited";
}
