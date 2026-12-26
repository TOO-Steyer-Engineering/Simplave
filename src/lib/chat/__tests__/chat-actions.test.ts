import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const rpc = vi.fn();
  const getUser = vi.fn(async () => ({
    data: { user: { id: "user-1" } },
    error: null,
  }));
  return {
    rpc,
    getUser,
    createClient: vi.fn(async () => ({
      rpc,
      auth: { getUser },
    })),
    hasPermission: vi.fn(async () => true),
    getSessionTenantId: vi.fn(async () => "tenant-1"),
    notifyChatMessage: vi.fn(async () => 1),
    mintLivekitToken: vi.fn(async () => "test-token"),
    attemptQueuedLivekitRemoval: vi.fn(
      async (): Promise<{ status: "removed" | "queued" }> => ({
        status: "removed",
      }),
    ),
  };
});

vi.mock("@/lib/database/server", () => ({
  createClient: mocks.createClient,
  createServiceRoleClient: vi.fn(),
}));
vi.mock("@/lib/permissions/requirePermission", () => ({
  hasPermission: mocks.hasPermission,
  PERMISSION_KEYS: { CHAT_USE: "chat.use" },
}));
vi.mock("@/lib/server/sessionTenant", () => ({
  getSessionTenantId: mocks.getSessionTenantId,
}));
vi.mock("@/lib/notifications/notify-chat-message", () => ({
  notifyChatMessage: mocks.notifyChatMessage,
}));
vi.mock("@/lib/chat/livekit-token.server", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/chat/livekit-token.server")
  >();
  return {
    ...actual,
    mintLivekitToken: mocks.mintLivekitToken,
  };
});
vi.mock("@/lib/chat/livekit-removal-queue.server", () => ({
  attemptQueuedLivekitRemoval: mocks.attemptQueuedLivekitRemoval,
}));

import {
  acceptChatCallAction,
  declineChatCallAction,
  endChatCallForAllAction,
  getChatCallAction,
  hangupChatCallAction,
  heartbeatChatCallAction,
  incomingChatCallsAction,
  joinChatCallAction,
  leaveChatCallAction,
  leaveChatRoomAction,
  removeChatMemberAction,
  rejectChatCallAction,
  sendChatMessageAction,
  startChatCallAction,
  toggleChatReactionAction,
} from "@/app/(main)/dashboard/chat/actions";
import { mapChatCall } from "@/lib/chat/map-chat-rpc";
import { NOTIFICATION_SOURCE, OPEN_CHAT_EVENT } from "@/lib/notifications/live-notification-diff";

describe("chat notification constants", () => {
  it("definiert CHAT_MESSAGE und open-chat Event", () => {
    expect(NOTIFICATION_SOURCE.CHAT_MESSAGE).toBe("CHAT_MESSAGE");
    expect(OPEN_CHAT_EVENT).toBe("easyerp:open-chat");
  });
});

describe("sendChatMessageAction", () => {
  const roomId = "room-1";

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.attemptQueuedLivekitRemoval.mockResolvedValue({ status: "removed" });
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });
    mocks.rpc.mockResolvedValue({ data: "msg-1", error: null });
  });

  it("lehnt leeren Text ab ohne RPC", async () => {
    const result = await sendChatMessageAction(roomId, "   ");

    expect(result).toEqual({ ok: false, error: "empty" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("lehnt ohne chat.use ab ohne RPC", async () => {
    mocks.hasPermission.mockResolvedValue(false);

    const result = await sendChatMessageAction(roomId, "Hallo");

    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.notifyChatMessage).not.toHaveBeenCalled();
  });

  it("lehnt 4001 Zeichen ab", async () => {
    const result = await sendChatMessageAction(roomId, "a".repeat(4001));

    expect(result).toEqual({ ok: false, error: "too_long" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("mappt chat_forbidden", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "chat_forbidden" } });

    const result = await sendChatMessageAction(roomId, "Hallo");

    expect(result).toEqual({ ok: false, error: "chat_forbidden" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_send_message", {
      p_room_id: roomId,
      p_body: "Hallo",
    });
    expect(mocks.notifyChatMessage).not.toHaveBeenCalled();
  });

  it("ruft notifyChatMessage nach erfolgreichem Send mit home_tenant_id, Empfängern ohne Autor, roomId und preview auf", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_send_message") {
        return { data: "msg-1", error: null };
      }
      if (fn === "chat_list_member_ids") {
        return {
          data: [
            { user_id: "user-1", display_name: "Self" },
            { user_id: "user-2", display_name: "Peer A" },
            { user_id: "user-3", display_name: "Peer B" },
          ],
          error: null,
        };
      }
      if (fn === "chat_room_home_tenant") {
        return { data: "home-tenant-9", error: null };
      }
      return { data: null, error: null };
    });

    const result = await sendChatMessageAction(roomId, "Hallo Team");

    expect(result).toEqual({ ok: true, id: "msg-1" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_send_message", {
      p_room_id: roomId,
      p_body: "Hallo Team",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_list_member_ids", { p_room_id: roomId });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_room_home_tenant", { p_room_id: roomId });
    expect(mocks.notifyChatMessage).toHaveBeenCalledOnce();
    expect(mocks.notifyChatMessage).toHaveBeenCalledWith({
      tenantId: "home-tenant-9",
      recipientIds: ["user-2", "user-3"],
      roomId,
      preview: "Hallo Team",
    });
  });
});

const CALL_ID = "11111111-1111-4111-8111-111111111111";
const ROOM_ID = "22222222-2222-4222-8222-222222222222";
const USER_CALLER = "33333333-3333-4333-8333-333333333333";
const USER_CALLEE = "44444444-4444-4444-8444-444444444444";

const sampleCallRow = {
  id: CALL_ID,
  room_id: ROOM_ID,
  livekit_room: "lk-room-1",
  status: "ringing",
  started_at: null,
  ended_at: null,
  ended_reason: null,
  created_at: "2026-09-09T10:00:00Z",
  room_kind: "dm",
  room_title: null,
  initiated_by: USER_CALLER,
  initiator_name: "Caller",
  media_mode: "audio",
  participants: [
    {
      user_id: USER_CALLER,
      display_name: "Caller",
      state: "joined",
      invited_at: "2026-09-09T10:00:00Z",
      joined_at: "2026-09-09T10:00:00Z",
      left_at: null,
      last_seen_at: "2026-09-09T10:00:00Z",
    },
    {
      user_id: USER_CALLEE,
      display_name: "Callee",
      state: "invited",
      invited_at: "2026-09-09T10:00:00Z",
      joined_at: null,
      left_at: null,
      last_seen_at: null,
    },
  ],
};

const sampleMappedCall = mapChatCall(sampleCallRow);

describe("startChatCallAction", () => {
  const roomId = ROOM_ID;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_CALLER } },
      error: null,
    });
    mocks.mintLivekitToken.mockResolvedValue("test-token");
  });

  it("lehnt ohne chat.use ab ohne RPC", async () => {
    mocks.hasPermission.mockResolvedValue(false);

    const result = await startChatCallAction(roomId);

    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("mappt busy von chat_call_start", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "busy" } });

    const result = await startChatCallAction(roomId);

    expect(result).toEqual({ ok: false, error: "busy" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_start", {
      p_room_id: roomId,
      p_media_mode: "audio",
    });
    expect(mocks.mintLivekitToken).not.toHaveBeenCalled();
  });

  it("liefert Call und Token nach erfolgreichem Start", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_start") {
        return { data: CALL_ID, error: null };
      }
      if (fn === "chat_call_get") {
        return { data: [sampleCallRow], error: null };
      }
      return { data: null, error: null };
    });

    const result = await startChatCallAction(roomId);

    expect(result).toEqual({
      ok: true,
      call: sampleMappedCall,
      token: "test-token",
      livekitUrl: "",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_start", {
      p_room_id: roomId,
      p_media_mode: "audio",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_get", { p_call_id: CALL_ID });
    expect(mocks.mintLivekitToken).toHaveBeenCalledWith({
      callId: CALL_ID,
      userId: USER_CALLER,
      livekitRoom: "lk-room-1",
    });
  });

  it("propagiert video und ungültige mediaMode-Werte unverändert an die RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "invalid_media_mode" } });

    const videoResult = await startChatCallAction(roomId, "video");
    const invalidResult = await startChatCallAction(
      roomId,
      "screenshare" as "audio",
    );

    expect(videoResult).toEqual({ ok: false, error: "invalid_media_mode" });
    expect(invalidResult).toEqual({ ok: false, error: "invalid_media_mode" });
    expect(mocks.rpc).toHaveBeenNthCalledWith(1, "chat_call_start", {
      p_room_id: roomId,
      p_media_mode: "video",
    });
    expect(mocks.rpc).toHaveBeenNthCalledWith(2, "chat_call_start", {
      p_room_id: roomId,
      p_media_mode: "screenshare",
    });
  });

  it.each(["declined", "left", "missed"] as const)(
    "mintet nach Start keinen Token für eigenen Zustand %s",
    async (state) => {
      mocks.rpc.mockImplementation(async (fn: string) => {
        if (fn === "chat_call_start") return { data: CALL_ID, error: null };
        if (fn === "chat_call_get") {
          return {
            data: [{
              ...sampleCallRow,
              participants: sampleCallRow.participants.map((participant) => (
                participant.user_id === USER_CALLER
                  ? { ...participant, state }
                  : participant
              )),
            }],
            error: null,
          };
        }
        return { data: null, error: null };
      });

      await expect(startChatCallAction(roomId)).resolves.toEqual({
        ok: false,
        error: "not_participant",
      });
      expect(mocks.mintLivekitToken).not.toHaveBeenCalled();
      expect(mocks.rpc).not.toHaveBeenCalledWith("chat_call_fail", expect.anything());
    },
  );

  it("mintet nach Start keinen Token für einen fremden Nutzer", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "55555555-5555-4555-8555-555555555555" } },
      error: null,
    });
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_start") return { data: CALL_ID, error: null };
      if (fn === "chat_call_get") return { data: [sampleCallRow], error: null };
      return { data: null, error: null };
    });

    await expect(startChatCallAction(roomId)).resolves.toEqual({
      ok: false,
      error: "not_participant",
    });
    expect(mocks.mintLivekitToken).not.toHaveBeenCalled();
  });

  it("markiert Call als failed wenn Token-Mint nach Start fehlschlägt", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_start") {
        return { data: CALL_ID, error: null };
      }
      if (fn === "chat_call_get") {
        return { data: [sampleCallRow], error: null };
      }
      if (fn === "chat_call_fail") {
        return { data: CALL_ID, error: null };
      }
      return { data: null, error: null };
    });
    mocks.mintLivekitToken.mockRejectedValue(new Error("livekit_unconfigured"));

    const result = await startChatCallAction(roomId);

    expect(result).toEqual({ ok: false, error: "livekit_unconfigured" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_fail", {
      p_call_id: CALL_ID,
      p_reason: "livekit",
    });
  });

  it("kompensiert Get-Fehler nach Start participant-aware und behält den Originalfehler", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_start") return { data: CALL_ID, error: null };
      if (fn === "chat_call_get") {
        return { data: null, error: { message: "call_snapshot_failed" } };
      }
      if (fn === "chat_call_fail") {
        throw new Error("compensation_failed");
      }
      return { data: null, error: null };
    });

    await expect(startChatCallAction(roomId)).resolves.toEqual({
      ok: false,
      error: "call_snapshot_failed",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_fail", {
      p_call_id: CALL_ID,
      p_reason: "connection_failed",
    });
  });

  it("behält Tokenfehler auch bei abgelehnter Start-Kompensation", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_start") return { data: CALL_ID, error: null };
      if (fn === "chat_call_get") return { data: [sampleCallRow], error: null };
      if (fn === "chat_call_fail") throw new Error("compensation_failed");
      return { data: null, error: null };
    });
    mocks.mintLivekitToken.mockRejectedValue(new Error("token_mint_failed"));

    await expect(startChatCallAction(roomId)).resolves.toEqual({
      ok: false,
      error: "token_mint_failed",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_fail", {
      p_call_id: CALL_ID,
      p_reason: "livekit",
    });
  });
});

describe("joinChatCallAction", () => {
  const callId = CALL_ID;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_CALLEE } },
      error: null,
    });
    mocks.mintLivekitToken.mockResolvedValue("test-token");
  });

  it("liefert Call und Token nach erfolgreichem Join", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_join") {
        return { data: callId, error: null };
      }
      if (fn === "chat_call_get") {
        return {
          data: [{ ...sampleCallRow, status: "active", started_at: "2026-09-09T10:01:00Z" }],
          error: null,
        };
      }
      return { data: null, error: null };
    });

    const result = await joinChatCallAction(callId);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.token).toBe("test-token");
      expect(result.call.status).toBe("active");
      expect(result.call.startedAt).toBe("2026-09-09T10:01:00Z");
    }
    expect(mocks.mintLivekitToken).toHaveBeenCalledWith({
      callId,
      userId: USER_CALLEE,
      livekitRoom: "lk-room-1",
    });
  });

  it("propagiert call_full ohne Call-Lookup oder Token", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "call_full" } });

    const result = await joinChatCallAction(callId);

    expect(result).toEqual({ ok: false, error: "call_full" });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.mintLivekitToken).not.toHaveBeenCalled();
  });

  it("behält accept als deprecated Delegate", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_join") return { data: callId, error: null };
      if (fn === "chat_call_get") return { data: [sampleCallRow], error: null };
      return { data: null, error: null };
    });

    const result = await acceptChatCallAction(callId);

    expect(result.ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_join", { p_call_id: callId });
  });

  it("verlässt nur selbst den Call wenn Token-Mint nach Join fehlschlägt", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_join") {
        return { data: callId, error: null };
      }
      if (fn === "chat_call_get") {
        return {
          data: [{ ...sampleCallRow, status: "active", started_at: "2026-09-09T10:01:00Z" }],
          error: null,
        };
      }
      if (fn === "chat_call_leave") {
        return { data: callId, error: null };
      }
      return { data: null, error: null };
    });
    mocks.mintLivekitToken.mockRejectedValue(new Error("livekit_unconfigured"));

    const result = await joinChatCallAction(callId);

    expect(result).toEqual({ ok: false, error: "livekit_unconfigured" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_leave", {
      p_call_id: callId,
    });
    expect(mocks.rpc).not.toHaveBeenCalledWith("chat_call_fail", expect.anything());
  });

  it("kompensiert Get-Fehler nach Join nur für den eigenen Participant", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_join") return { data: callId, error: null };
      if (fn === "chat_call_get") {
        return { data: null, error: { message: "call_snapshot_failed" } };
      }
      if (fn === "chat_call_leave") throw new Error("compensation_failed");
      return { data: null, error: null };
    });

    await expect(joinChatCallAction(callId)).resolves.toEqual({
      ok: false,
      error: "call_snapshot_failed",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_leave", {
      p_call_id: callId,
    });
    expect(mocks.rpc).not.toHaveBeenCalledWith("chat_call_fail", expect.anything());
  });

  it("behält Tokenfehler auch bei abgelehnter Join-Kompensation", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_join") return { data: callId, error: null };
      if (fn === "chat_call_get") {
        return {
          data: [{ ...sampleCallRow, status: "active" }],
          error: null,
        };
      }
      if (fn === "chat_call_leave") throw new Error("compensation_failed");
      return { data: null, error: null };
    });
    mocks.mintLivekitToken.mockRejectedValue(new Error("token_mint_failed"));

    await expect(joinChatCallAction(callId)).resolves.toEqual({
      ok: false,
      error: "token_mint_failed",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_leave", {
      p_call_id: callId,
    });
    expect(mocks.rpc).not.toHaveBeenCalledWith("chat_call_fail", expect.anything());
  });
});

describe("rejectChatCallAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_CALLEE } },
      error: null,
    });
    mocks.rpc.mockResolvedValue({ data: CALL_ID, error: null });
  });

  it("ruft chat_call_decline über deprecated reject auf", async () => {
    const result = await rejectChatCallAction(CALL_ID);

    expect(result).toEqual({ ok: true, id: CALL_ID });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_decline", { p_call_id: CALL_ID });
  });

  it("stellt decline als primäre Action bereit", async () => {
    await expect(declineChatCallAction(CALL_ID)).resolves.toEqual({
      ok: true,
      id: CALL_ID,
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_decline", { p_call_id: CALL_ID });
  });
});

describe("hangupChatCallAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_CALLER } },
      error: null,
    });
    mocks.rpc.mockResolvedValue({ data: CALL_ID, error: null });
  });

  it("ruft chat_call_leave über deprecated hangup auf", async () => {
    const result = await hangupChatCallAction(CALL_ID);

    expect(result).toEqual({ ok: true, id: CALL_ID });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_leave", { p_call_id: CALL_ID });
  });

  it("stellt leave als primäre Action bereit", async () => {
    await expect(leaveChatCallAction(CALL_ID)).resolves.toEqual({
      ok: true,
      id: CALL_ID,
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_leave", { p_call_id: CALL_ID });
  });
});

describe("participant-aware call controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_CALLEE } },
      error: null,
    });
  });

  it("propagiert not_initiator beim Enden für alle", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "not_initiator" } });

    await expect(endChatCallForAllAction(CALL_ID)).resolves.toEqual({
      ok: false,
      error: "not_initiator",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_end_for_all", {
      p_call_id: CALL_ID,
    });
  });

  it("sendet Heartbeats über die participant-aware RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: "2026-09-21T00:00:00Z", error: null });

    await expect(heartbeatChatCallAction(CALL_ID)).resolves.toEqual({
      ok: true,
      id: "2026-09-21T00:00:00Z",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_heartbeat", {
      p_call_id: CALL_ID,
    });
  });
});

describe("removeChatMemberAction LiveKit cleanup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.attemptQueuedLivekitRemoval.mockResolvedValue({ status: "removed" });
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_CALLER } },
      error: null,
    });
  });

  it("nutzt nur das atomar von chat_remove_member gelieferte LiveKit-Ziel", async () => {
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_remove_member") {
        return {
          data: [{ room_id: ROOM_ID, livekit_room: "lk-room-1" }],
          error: null,
        };
      }
      return { data: null, error: null };
    });

    await expect(removeChatMemberAction(ROOM_ID, USER_CALLEE)).resolves.toEqual({
      ok: true,
      id: ROOM_ID,
    });
    expect(mocks.rpc.mock.calls.map(([fn]) => fn)).toEqual(["chat_remove_member"]);
    expect(mocks.attemptQueuedLivekitRemoval).toHaveBeenCalledWith(
      "lk-room-1",
      USER_CALLEE,
    );
  });

  it("lässt DB-Erfolg bei dauerhaft gequeuedem LiveKit-Removal maßgeblich", async () => {
    mocks.rpc.mockResolvedValue({
      data: [{ room_id: ROOM_ID, livekit_room: "lk-room-1" }],
      error: null,
    });
    mocks.attemptQueuedLivekitRemoval.mockResolvedValue({ status: "queued" });

    await expect(removeChatMemberAction(ROOM_ID, USER_CALLEE)).resolves.toEqual({
      ok: true,
      id: ROOM_ID,
    });
    expect(mocks.attemptQueuedLivekitRemoval).toHaveBeenCalledOnce();
  });

  it("überspringt LiveKit wenn das atomare Ergebnis kein Participant-Ziel enthält", async () => {
    mocks.rpc.mockResolvedValue({
      data: [{ room_id: ROOM_ID, livekit_room: null }],
      error: null,
    });

    await expect(removeChatMemberAction(ROOM_ID, USER_CALLEE)).resolves.toEqual({
      ok: true,
      id: ROOM_ID,
    });
    expect(mocks.attemptQueuedLivekitRemoval).not.toHaveBeenCalled();
  });
});

describe("incomingChatCallsAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_CALLEE } },
      error: null,
    });
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_expire_ringing") {
        return { data: 1, error: null };
      }
      if (fn === "chat_call_incoming") {
        return { data: [sampleCallRow], error: null };
      }
      return { data: null, error: null };
    });
  });

  it("ruft expire vor incoming auf", async () => {
    const result = await incomingChatCallsAction();

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.calls).toHaveLength(1);
      expect(result.calls[0].callId).toBe(CALL_ID);
    }
    const rpcOrder = mocks.rpc.mock.calls.map((call) => call[0]);
    expect(rpcOrder).toEqual(["chat_call_expire_ringing", "chat_call_incoming"]);
  });
});

describe("getChatCallAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: USER_CALLER } },
      error: null,
    });
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "chat_call_expire_ringing") {
        return { data: 1, error: null };
      }
      if (fn === "chat_call_get") {
        return { data: [sampleCallRow], error: null };
      }
      return { data: null, error: null };
    });
  });

  it("führt Ring-Expiry vor chat_call_get aus", async () => {
    const result = await getChatCallAction(CALL_ID);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.call.callId).toBe(CALL_ID);
    }
    expect(mocks.rpc.mock.calls.map(([fn]) => fn)).toEqual([
      "chat_call_expire_ringing",
      "chat_call_get",
    ]);
    expect(mocks.rpc).toHaveBeenLastCalledWith("chat_call_get", {
      p_call_id: CALL_ID,
    });
  });

  it("bricht bei Ring-Expiry-Fehler vor chat_call_get ab", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "expire_failed" },
    });

    await expect(getChatCallAction(CALL_ID)).resolves.toEqual({
      ok: false,
      error: "expire_failed",
    });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_expire_ringing");
  });
});

describe("toggleChatReactionAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
  });

  it("lehnt ungültige Emojis ab ohne RPC", async () => {
    const result = await toggleChatReactionAction("msg-1", "🙂");
    expect(result).toEqual({ ok: false, error: "invalid_emoji" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("ruft chat_toggle_reaction für erlaubte Emojis", async () => {
    const result = await toggleChatReactionAction("msg-1", "👍");
    expect(result).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_toggle_reaction", {
      p_message_id: "msg-1",
      p_emoji: "👍",
    });
  });
});

describe("leaveChatRoomAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.getSessionTenantId.mockResolvedValue("tenant-1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });
    mocks.rpc.mockResolvedValue({ data: "room-1", error: null });
  });

  it("ruft chat_leave_room auf", async () => {
    const result = await leaveChatRoomAction("room-1");
    expect(result).toEqual({ ok: true, id: "room-1" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_leave_room", { p_room_id: "room-1" });
  });

  it("mappt last_member ohne Erfolgsfall", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "last_member" } });
    const result = await leaveChatRoomAction("room-1");
    expect(result).toEqual({ ok: false, error: "last_member" });
  });
});
