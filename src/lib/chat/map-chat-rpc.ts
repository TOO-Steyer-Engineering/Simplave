import type {
  ChatCall,
  ChatCallMediaMode,
  ChatCallParticipant,
  ChatCallParticipantState,
} from "@/lib/chat/chat-call-types";
import type { ChatCallStatus } from "@/lib/chat/chat-call-state";
import type {
  ChatMember,
  ChatMessage,
  ChatMessageReaction,
  ChatRoom,
} from "@/lib/chat/chat-types";

const CHAT_CALL_STATUSES = new Set<ChatCallStatus>(["ringing", "active", "ended", "failed"]);
const CHAT_CALL_PARTICIPANT_STATES = new Set<ChatCallParticipantState>([
  "invited",
  "joined",
  "declined",
  "left",
  "missed",
]);
const GROUP_ROOM_TITLE_FALLBACK = "Group";
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ChatCallParticipantMappingError extends Error {
  constructor(message = "invalid_chat_call_participant") {
    super(message);
    this.name = "ChatCallParticipantMappingError";
  }
}

function textField(row: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = row[key];
    if (value == null) continue;
    if (typeof value === "object") continue;
    const text = String(value).trim();
    if (text && text !== "[object Object]") return text;
  }
  return null;
}

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function idField(row: Record<string, unknown>, ...keys: string[]): string {
  return textField(row, ...keys) ?? "";
}

function uuidField(row: Record<string, unknown>, ...keys: string[]): string | null {
  const value = idField(row, ...keys);
  return value && isUuid(value) ? value : null;
}

function timestampField(row: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = row[key];
    if (value == null) continue;
    if (typeof value !== "string") continue;
    const text = value.trim();
    if (!text || Number.isNaN(Date.parse(text))) continue;
    return text;
  }
  return null;
}

function normalizeChatCallStatus(raw: unknown): ChatCallStatus {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (CHAT_CALL_STATUSES.has(text as ChatCallStatus)) {
    return text as ChatCallStatus;
  }
  if (text === "rejected" || text === "missed") {
    return "ended";
  }
  return "failed";
}

function normalizeMediaMode(raw: unknown): ChatCallMediaMode {
  const text = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return text === "video" ? "video" : "audio";
}

function normalizeRoomKind(raw: unknown): "dm" | "group" {
  const text = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return text === "group" ? "group" : "dm";
}

function normalizeParticipantState(raw: unknown): ChatCallParticipantState {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (CHAT_CALL_PARTICIPANT_STATES.has(text as ChatCallParticipantState)) {
    return text as ChatCallParticipantState;
  }
  return "invited";
}

function mapRoomTitle(roomKind: "dm" | "group", raw: unknown): string | null {
  let title: string | null = null;
  if (typeof raw === "string") {
    title = raw.trim() || null;
  } else if (raw != null && typeof raw !== "object") {
    const text = String(raw).trim();
    title = text && text !== "[object Object]" ? text : null;
  }
  if (title) return title;
  return roomKind === "group" ? GROUP_ROOM_TITLE_FALLBACK : null;
}

function parseParticipantsRaw(raw: unknown): Record<string, unknown>[] {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  return value.filter(
    (entry): entry is Record<string, unknown> =>
      entry != null && typeof entry === "object" && !Array.isArray(entry),
  );
}

function tryMapChatCallParticipant(row: Record<string, unknown>): ChatCallParticipant | null {
  const userId = uuidField(row, "user_id", "userId");
  const invitedAt = timestampField(row, "invited_at", "invitedAt");
  if (!userId || !invitedAt) return null;

  return {
    userId,
    displayName: textField(row, "display_name", "displayName") ?? "",
    state: normalizeParticipantState(row.state),
    invitedAt,
    joinedAt: timestampField(row, "joined_at", "joinedAt"),
    leftAt: timestampField(row, "left_at", "leftAt"),
    lastSeenAt: timestampField(row, "last_seen_at", "lastSeenAt"),
  };
}

function mapParticipants(raw: unknown): ChatCallParticipant[] {
  return parseParticipantsRaw(raw)
    .map((entry) => tryMapChatCallParticipant(entry))
    .filter((participant): participant is ChatCallParticipant => participant != null);
}

function deriveLegacyCallee(
  initiatedBy: string,
  participants: ChatCallParticipant[],
): { calleeId: string; calleeName: string } {
  const other = participants.find((participant) => participant.userId && participant.userId !== initiatedBy);
  return {
    calleeId: other?.userId ?? "",
    calleeName: other?.displayName ?? "",
  };
}

function mapReactions(raw: unknown): ChatMessageReaction[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const row = entry as Record<string, unknown>;
      const emoji = textField(row, "emoji");
      if (!emoji) return null;
      return {
        emoji,
        count: Number(row.count ?? 0),
        mine: Boolean(row.mine),
      };
    })
    .filter((entry): entry is ChatMessageReaction => entry != null && entry.count > 0);
}

export function mapChatCallParticipant(row: Record<string, unknown>): ChatCallParticipant {
  const participant = tryMapChatCallParticipant(row);
  if (!participant) {
    throw new ChatCallParticipantMappingError();
  }
  return participant;
}

export function mapChatCall(row: Record<string, unknown>): ChatCall {
  const roomKind = normalizeRoomKind(row.room_kind ?? row.roomKind);
  const initiatedBy = idField(row, "initiated_by", "initiatedBy");
  const initiatorName = textField(row, "initiator_name", "initiatorName") ?? "";
  const participants = mapParticipants(row.participants);
  const legacyCallee = deriveLegacyCallee(initiatedBy, participants);

  return {
    callId: idField(row, "id", "callId"),
    roomId: idField(row, "room_id", "roomId"),
    livekitRoom: idField(row, "livekit_room", "livekitRoom"),
    status: normalizeChatCallStatus(row.status),
    startedAt: timestampField(row, "started_at", "startedAt"),
    endedAt: timestampField(row, "ended_at", "endedAt"),
    endedReason: textField(row, "ended_reason", "endedReason"),
    createdAt: idField(row, "created_at", "createdAt"),
    roomKind,
    roomTitle: mapRoomTitle(roomKind, row.room_title ?? row.roomTitle),
    initiatedBy,
    initiatorName,
    mediaMode: normalizeMediaMode(row.media_mode ?? row.mediaMode),
    participants,
    callerId: initiatedBy,
    callerName: initiatorName,
    calleeId: legacyCallee.calleeId,
    calleeName: legacyCallee.calleeName,
  };
}

export function mapChatRoom(row: Record<string, unknown>): ChatRoom {
  const kind = textField(row, "kind") === "group" ? "group" : "dm";
  return {
    roomId: String(row.room_id ?? row.roomId ?? ""),
    kind,
    title: textField(row, "title"),
    peerName: textField(row, "peer_name", "peerName"),
    peerUserId: textField(row, "peer_user_id", "peerUserId"),
    lastMessageAt: textField(row, "last_message_at", "lastMessageAt"),
    lastAuthorId: textField(row, "last_author_id", "lastAuthorId"),
    lastReadAt: String(row.last_read_at ?? row.lastReadAt ?? ""),
    unread: Boolean(row.unread),
  };
}

export function mapChatMember(row: Record<string, unknown>): ChatMember {
  return {
    userId: String(row.user_id ?? row.userId ?? ""),
    displayName: textField(row, "display_name", "displayName") ?? "",
  };
}

export function mapChatMessage(row: Record<string, unknown>): ChatMessage {
  return {
    id: String(row.id ?? ""),
    authorId: String(row.author_id ?? row.authorId ?? ""),
    authorName: textField(row, "author_name", "authorName") ?? "",
    body: String(row.body ?? ""),
    createdAt: String(row.created_at ?? row.createdAt ?? ""),
    seen: Boolean(row.seen),
    kind: row.kind === "call_event" ? "call_event" : "text",
    reactions: mapReactions(row.reactions),
  };
}
