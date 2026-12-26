import { createClient } from "@/lib/database/server";
import type { ChatCall, ChatCallMediaMode } from "@/lib/chat/chat-call-types";
import type { ChatCandidate, ChatMember, ChatMessage, ChatRoom } from "@/lib/chat/chat-types";
import { mapChatCall, mapChatMember, mapChatMessage, mapChatRoom } from "@/lib/chat/map-chat-rpc";

type RpcFail = { ok: false; error: string };
type RpcOk<T> = { ok: true; data: T };

function fail(error: { message: string }): RpcFail {
  return { ok: false, error: error.message };
}

function mapCandidate(row: Record<string, unknown>): ChatCandidate {
  return {
    userId: String(row.user_id),
    displayName: String(row.display_name ?? ""),
  };
}

export async function chatListRooms(): Promise<RpcOk<ChatRoom[]> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_list_rooms");
  if (error) return fail(error);
  return { ok: true, data: (data ?? []).map((row: Record<string, unknown>) => mapChatRoom(row)) };
}

export async function chatListMessages(
  roomId: string,
  after?: string | null,
): Promise<RpcOk<ChatMessage[]> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_list_messages", {
    p_room_id: roomId,
    p_after: after ?? null,
  });
  if (error) return fail(error);
  return { ok: true, data: (data ?? []).map((row: Record<string, unknown>) => mapChatMessage(row)) };
}

export async function chatListMemberIds(roomId: string): Promise<RpcOk<string[]> | RpcFail> {
  const members = await chatListMembers(roomId);
  if (!members.ok) return members;
  return { ok: true, data: members.data.map((member) => member.userId) };
}

export async function chatListMembers(roomId: string): Promise<RpcOk<ChatMember[]> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_list_member_ids", { p_room_id: roomId });
  if (error) return fail(error);
  return {
    ok: true,
    data: (data ?? []).map((row: Record<string, unknown>) => mapChatMember(row)),
  };
}

export async function chatRoomHomeTenant(roomId: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_room_home_tenant", { p_room_id: roomId });
  if (error) return fail(error);
  if (data == null) return { ok: false, error: "room_not_found" };
  return { ok: true, data: String(data) };
}

export async function chatListCandidates(
  roomId?: string | null,
): Promise<RpcOk<ChatCandidate[]> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_list_candidates", {
    p_room_id: roomId ?? null,
  });
  if (error) return fail(error);
  return { ok: true, data: (data ?? []).map((row: Record<string, unknown>) => mapCandidate(row)) };
}

export async function chatUnreadCount(): Promise<RpcOk<number> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_unread_count");
  if (error) return fail(error);
  return { ok: true, data: Number(data ?? 0) };
}

export async function chatEnsureDm(otherUserId: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_ensure_dm", { p_other_user_id: otherUserId });
  if (error) return fail(error);
  return { ok: true, data: String(data) };
}

export async function chatCreateGroup(
  title: string,
  memberIds: string[],
): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_create_group", {
    p_title: title,
    p_member_ids: memberIds,
  });
  if (error) return fail(error);
  return { ok: true, data: String(data) };
}

export async function chatAddMember(
  roomId: string,
  userId: string,
): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_add_member", {
    p_room_id: roomId,
    p_user_id: userId,
  });
  if (error) return fail(error);
  return { ok: true, data: String(data) };
}

export async function chatRemoveMember(
  roomId: string,
  userId: string,
): Promise<RpcOk<{ roomId: string; livekitRoom: string | null }> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_remove_member", {
    p_room_id: roomId,
    p_user_id: userId,
  });
  if (error) return fail(error);
  const row = (data ?? [])[0] as Record<string, unknown> | undefined;
  if (!row) return { ok: false, error: "member_remove_failed" };
  return {
    ok: true,
    data: {
      roomId: String(row.room_id),
      livekitRoom: row.livekit_room == null ? null : String(row.livekit_room),
    },
  };
}

export async function chatLeaveRoom(roomId: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_leave_room", {
    p_room_id: roomId,
  });
  if (error) return fail(error);
  return { ok: true, data: String(data) };
}

export async function chatSendMessage(
  roomId: string,
  body: string,
): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_send_message", {
    p_room_id: roomId,
    p_body: body,
  });
  if (error) return fail(error);
  return { ok: true, data: String(data) };
}

export async function chatMarkRead(roomId: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_mark_read", { p_room_id: roomId });
  if (error) return fail(error);
  return { ok: true, data: String(data) };
}

export async function chatToggleReaction(
  messageId: string,
  emoji: string,
): Promise<RpcOk<boolean> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_toggle_reaction", {
    p_message_id: messageId,
    p_emoji: emoji,
  });
  if (error) return fail(error);
  return { ok: true, data: Boolean(data) };
}

export async function chatCallStart(
  roomId: string,
  mediaMode: ChatCallMediaMode = "audio",
): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_start", {
    p_room_id: roomId,
    p_media_mode: mediaMode,
  });
  if (error) return fail(error);
  if (data == null) return { ok: false, error: "call_start_failed" };
  return { ok: true, data: String(data) };
}

export async function chatCallJoin(callId: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_join", { p_call_id: callId });
  if (error) return fail(error);
  if (data == null) return { ok: false, error: "call_join_failed" };
  return { ok: true, data: String(data) };
}

/** @deprecated Removal Task P2.4 — use `chatCallJoin`. */
export async function chatCallAccept(callId: string): Promise<RpcOk<string> | RpcFail> {
  return chatCallJoin(callId);
}

export async function chatCallDecline(callId: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_decline", { p_call_id: callId });
  if (error) return fail(error);
  if (data == null) return { ok: false, error: "call_decline_failed" };
  return { ok: true, data: String(data) };
}

/** @deprecated Removal Task P2.4 — use `chatCallDecline`. */
export async function chatCallReject(callId: string): Promise<RpcOk<string> | RpcFail> {
  return chatCallDecline(callId);
}

export async function chatCallLeave(callId: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_leave", { p_call_id: callId });
  if (error) return fail(error);
  if (data == null) return { ok: false, error: "call_leave_failed" };
  return { ok: true, data: String(data) };
}

/** @deprecated Removal Task P2.4 — use `chatCallLeave`. */
export async function chatCallHangup(callId: string): Promise<RpcOk<string> | RpcFail> {
  return chatCallLeave(callId);
}

export async function chatCallEndForAll(callId: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_end_for_all", { p_call_id: callId });
  if (error) return fail(error);
  if (data == null) return { ok: false, error: "call_end_for_all_failed" };
  return { ok: true, data: String(data) };
}

export async function chatCallHeartbeat(callId: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_heartbeat", { p_call_id: callId });
  if (error) return fail(error);
  if (data == null) return { ok: false, error: "call_heartbeat_failed" };
  return { ok: true, data: String(data) };
}

export async function chatCallActiveRoomName(
  roomId: string,
): Promise<RpcOk<string | null> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_active_room_name", {
    p_room_id: roomId,
  });
  if (error) return fail(error);
  return { ok: true, data: data == null ? null : String(data) };
}

export async function chatCallFail(callId: string, reason: string): Promise<RpcOk<string> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_fail", {
    p_call_id: callId,
    p_reason: reason,
  });
  if (error) return fail(error);
  return { ok: true, data: String(data) };
}

export async function chatCallExpireRinging(): Promise<RpcOk<number> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_expire_ringing");
  if (error) return fail(error);
  return { ok: true, data: Number(data ?? 0) };
}

export async function chatCallIncoming(): Promise<RpcOk<ChatCall[]> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_incoming");
  if (error) return fail(error);
  return {
    ok: true,
    data: (data ?? []).map((row: Record<string, unknown>) => mapChatCall(row)),
  };
}

export async function chatCallGet(callId: string): Promise<RpcOk<ChatCall> | RpcFail> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_call_get", { p_call_id: callId });
  if (error) return fail(error);
  const row = (data ?? [])[0] as Record<string, unknown> | undefined;
  if (!row) return { ok: false, error: "call_not_found" };
  return { ok: true, data: mapChatCall(row) };
}
