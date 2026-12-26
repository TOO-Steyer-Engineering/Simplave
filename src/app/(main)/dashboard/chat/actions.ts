"use server";

import { normalizeChatBody } from "@/lib/chat/chat-text";
import type { ChatCall, ChatCallMediaMode } from "@/lib/chat/chat-call-types";
import {
  chatAddMember,
  chatCallDecline,
  chatCallEndForAll,
  chatCallExpireRinging,
  chatCallFail,
  chatCallGet,
  chatCallHeartbeat,
  chatCallIncoming,
  chatCallJoin,
  chatCallLeave,
  chatCallStart,
  chatCreateGroup,
  chatEnsureDm,
  chatLeaveRoom,
  chatListCandidates,
  chatListMembers,
  chatListMemberIds,
  chatListMessages,
  chatListRooms,
  chatMarkRead,
  chatRemoveMember,
  chatRoomHomeTenant,
  chatSendMessage,
  chatUnreadCount,
  chatToggleReaction,
} from "@/lib/chat/chat.server";
import type {
  ChatActionResult,
  ChatCandidate,
  ChatMember,
  ChatMessage,
  ChatRoom,
} from "@/lib/chat/chat-types";
import { isChatReactionEmoji } from "@/lib/chat/chat-reactions";
import { readLivekitRuntimeConfig } from "@/lib/chat/livekit-config.server";
import { attemptQueuedLivekitRemoval } from "@/lib/chat/livekit-removal-queue.server";
import {
  canMintLivekitTokenForParticipant,
  mintLivekitToken,
} from "@/lib/chat/livekit-token.server";
import { createClient } from "@/lib/database/server";
import { notifyChatMessage } from "@/lib/notifications/notify-chat-message";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { getSessionTenantId } from "@/lib/server/sessionTenant";

async function requireChatContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" };

  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false as const, error: "tenant" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.CHAT_USE))) {
    return { ok: false as const, error: "forbidden" };
  }

  return { ok: true as const, tenantId, userId: user.id };
}

export async function listChatRoomsAction(): Promise<
  { ok: true; rooms: ChatRoom[] } | { ok: false; error: string }
> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatListRooms();
  if (!result.ok) return result;
  return { ok: true, rooms: result.data };
}

export async function listChatMessagesAction(
  roomId: string,
  after?: string | null,
): Promise<{ ok: true; messages: ChatMessage[] } | { ok: false; error: string }> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatListMessages(roomId, after);
  if (!result.ok) return result;
  return { ok: true, messages: result.data };
}

export async function ensureDmAction(otherUserId: string): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatEnsureDm(otherUserId);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

export async function createGroupAction(
  title: string,
  memberIds: string[],
): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatCreateGroup(title, memberIds);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

export async function addChatMemberAction(roomId: string, userId: string): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatAddMember(roomId, userId);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

export async function removeChatMemberAction(
  roomId: string,
  userId: string,
): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatRemoveMember(roomId, userId);
  if (!result.ok) return result;

  if (result.data.livekitRoom) {
    await attemptQueuedLivekitRemoval(result.data.livekitRoom, userId);
  }

  return { ok: true, id: result.data.roomId };
}

export async function leaveChatRoomAction(roomId: string): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatLeaveRoom(roomId);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

export async function sendChatMessageAction(roomId: string, body: string): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const normalized = normalizeChatBody(body);
  if (!normalized.ok) return { ok: false, error: normalized.error };

  const result = await chatSendMessage(roomId, normalized.body);
  if (!result.ok) return result;

  const members = await chatListMemberIds(roomId);
  if (members.ok) {
    const recipientIds = members.data.filter((id) => id !== ctx.userId);
    if (recipientIds.length > 0) {
      const homeTenant = await chatRoomHomeTenant(roomId);
      await notifyChatMessage({
        tenantId: homeTenant.ok ? homeTenant.data : ctx.tenantId,
        recipientIds,
        roomId,
        preview: normalized.body,
      });
    }
  }

  return { ok: true, id: result.data };
}

export async function markChatReadAction(roomId: string): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatMarkRead(roomId);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

export async function toggleChatReactionAction(
  messageId: string,
  emoji: string,
): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  if (!isChatReactionEmoji(emoji)) {
    return { ok: false, error: "invalid_emoji" };
  }

  const result = await chatToggleReaction(messageId, emoji);
  if (!result.ok) return result;
  return { ok: true };
}

export async function listChatMembersAction(
  roomId: string,
): Promise<{ ok: true; members: ChatMember[] } | { ok: false; error: string }> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatListMembers(roomId);
  if (!result.ok) return result;
  return { ok: true, members: result.data };
}

export async function listChatCandidatesAction(
  roomId?: string | null,
): Promise<{ ok: true; candidates: ChatCandidate[] } | { ok: false; error: string }> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatListCandidates(roomId);
  if (!result.ok) return result;
  return { ok: true, candidates: result.data };
}

export async function chatUnreadCountAction(): Promise<
  { ok: true; count: number } | { ok: false; error: string }
> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatUnreadCount();
  if (!result.ok) return result;
  return { ok: true, count: result.data };
}

function livekitUrl(): string {
  return readLivekitRuntimeConfig()?.wsUrl ?? "";
}

async function mintCallToken(
  ctx: { userId: string },
  call: ChatCall,
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  if (!canMintLivekitTokenForParticipant(call, ctx.userId)) {
    return { ok: false, error: "not_participant" };
  }

  try {
    const token = await mintLivekitToken({
      callId: call.callId,
      userId: ctx.userId,
      livekitRoom: call.livekitRoom,
    });
    return { ok: true, token };
  } catch (error) {
    const message = error instanceof Error ? error.message : "livekit_unconfigured";
    return { ok: false, error: message };
  }
}

export type ChatCallSessionResult =
  | { ok: true; call: ChatCall; token: string; livekitUrl: string }
  | { ok: false; error: string };

async function bestEffortFailStartedCall(
  callId: string,
  reason: "connection_failed" | "livekit",
): Promise<void> {
  try {
    await chatCallFail(callId, reason);
  } catch {
    // Compensation must never replace the original post-start error.
  }
}

async function bestEffortLeaveJoinedCall(callId: string): Promise<void> {
  try {
    await chatCallLeave(callId);
  } catch {
    // Compensation must never replace the original post-join error.
  }
}

export async function startChatCallAction(
  roomId: string,
  mediaMode: ChatCallMediaMode = "audio",
): Promise<ChatCallSessionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const startResult = await chatCallStart(roomId, mediaMode);
  if (!startResult.ok) return startResult;

  const callResult = await chatCallGet(startResult.data);
  if (!callResult.ok) {
    await bestEffortFailStartedCall(startResult.data, "connection_failed");
    return callResult;
  }

  const tokenResult = await mintCallToken(ctx, callResult.data);
  if (!tokenResult.ok) {
    if (tokenResult.error !== "not_participant") {
      await bestEffortFailStartedCall(startResult.data, "livekit");
    }
    return tokenResult;
  }

  return {
    ok: true,
    call: callResult.data,
    token: tokenResult.token,
    livekitUrl: livekitUrl(),
  };
}

export async function joinChatCallAction(
  callId: string,
): Promise<ChatCallSessionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const joinResult = await chatCallJoin(callId);
  if (!joinResult.ok) return joinResult;

  const callResult = await chatCallGet(callId);
  if (!callResult.ok) {
    await bestEffortLeaveJoinedCall(callId);
    return callResult;
  }

  const tokenResult = await mintCallToken(ctx, callResult.data);
  if (!tokenResult.ok) {
    await bestEffortLeaveJoinedCall(callId);
    return tokenResult;
  }

  return {
    ok: true,
    call: callResult.data,
    token: tokenResult.token,
    livekitUrl: livekitUrl(),
  };
}

/** @deprecated Removal Task P2.10 — use `joinChatCallAction`. */
export async function acceptChatCallAction(
  callId: string,
): Promise<ChatCallSessionResult> {
  return joinChatCallAction(callId);
}

export async function declineChatCallAction(callId: string): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatCallDecline(callId);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

/** @deprecated Removal Task P2.10 — use `declineChatCallAction`. */
export async function rejectChatCallAction(callId: string): Promise<ChatActionResult> {
  return declineChatCallAction(callId);
}

export async function leaveChatCallAction(callId: string): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatCallLeave(callId);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

/** @deprecated Removal Task P2.10 — use `leaveChatCallAction`. */
export async function hangupChatCallAction(callId: string): Promise<ChatActionResult> {
  return leaveChatCallAction(callId);
}

export async function endChatCallForAllAction(
  callId: string,
): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatCallEndForAll(callId);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

export async function heartbeatChatCallAction(
  callId: string,
): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatCallHeartbeat(callId);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

export async function failChatCallAction(
  callId: string,
  reason: string,
): Promise<ChatActionResult> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const result = await chatCallFail(callId, reason);
  if (!result.ok) return result;
  return { ok: true, id: result.data };
}

export async function incomingChatCallsAction(): Promise<
  { ok: true; calls: ChatCall[] } | { ok: false; error: string }
> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const expireResult = await chatCallExpireRinging();
  if (!expireResult.ok) return expireResult;

  const incomingResult = await chatCallIncoming();
  if (!incomingResult.ok) return incomingResult;

  return { ok: true, calls: incomingResult.data };
}

export async function getChatCallAction(
  callId: string,
): Promise<{ ok: true; call: ChatCall } | { ok: false; error: string }> {
  const ctx = await requireChatContext();
  if (!ctx.ok) return ctx;

  const expireResult = await chatCallExpireRinging();
  if (!expireResult.ok) return expireResult;

  const result = await chatCallGet(callId);
  if (!result.ok) return result;
  return { ok: true, call: result.data };
}
