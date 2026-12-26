/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const rpc = vi.fn();
  return {
    rpc,
    createClient: vi.fn(async () => ({ rpc })),
  };
});

vi.mock("@/lib/database/server", () => ({
  createClient: mocks.createClient,
}));

import {
  chatCallAccept,
  chatCallActiveRoomName,
  chatCallDecline,
  chatCallEndForAll,
  chatCallHangup,
  chatCallHeartbeat,
  chatCallJoin,
  chatCallLeave,
  chatCallReject,
  chatCallStart,
  chatRemoveMember,
} from "../chat.server";

describe("chat call RPC wrappers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: "call-1", error: null });
  });

  it("ruft chat_call_start mit p_media_mode auf", async () => {
    await chatCallStart("room-1", "video");

    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_start", {
      p_room_id: "room-1",
      p_media_mode: "video",
    });
  });

  it("defaultet chat_call_start auf audio", async () => {
    await chatCallStart("room-1");

    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_start", {
      p_room_id: "room-1",
      p_media_mode: "audio",
    });
  });

  it("ruft join/decline/leave/end_for_all/heartbeat mit p_call_id auf", async () => {
    await chatCallJoin("call-1");
    await chatCallDecline("call-2");
    await chatCallLeave("call-3");
    await chatCallEndForAll("call-4");
    await chatCallHeartbeat("call-5");

    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_join", { p_call_id: "call-1" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_decline", { p_call_id: "call-2" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_leave", { p_call_id: "call-3" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_end_for_all", { p_call_id: "call-4" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_heartbeat", { p_call_id: "call-5" });
  });

  it("delegiert deprecated accept/decline/leave-aliases an join/decline/leave", async () => {
    await chatCallAccept("call-a");
    await chatCallReject("call-b");
    await chatCallHangup("call-c");

    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_join", { p_call_id: "call-a" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_decline", { p_call_id: "call-b" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_leave", { p_call_id: "call-c" });
    expect(mocks.rpc).not.toHaveBeenCalledWith("chat_call_accept", expect.anything());
    expect(mocks.rpc).not.toHaveBeenCalledWith("chat_call_reject", expect.anything());
    expect(mocks.rpc).not.toHaveBeenCalledWith("chat_call_hangup", expect.anything());
  });

  it("mappt chat_call_active_room_name mit p_room_id und null data", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: "lk-room-1", error: null });
    const active = await chatCallActiveRoomName("room-1");
    expect(active).toEqual({ ok: true, data: "lk-room-1" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_call_active_room_name", {
      p_room_id: "room-1",
    });

    mocks.rpc.mockResolvedValueOnce({ data: null, error: null });
    const missing = await chatCallActiveRoomName("room-2");
    expect(missing).toEqual({ ok: true, data: null });
  });

  it("mappt das atomare chat_remove_member Ergebnis mit LiveKit-Raum", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: [{ room_id: "room-1", livekit_room: "lk-room-1" }],
      error: null,
    });

    await expect(chatRemoveMember("room-1", "user-1")).resolves.toEqual({
      ok: true,
      data: { roomId: "room-1", livekitRoom: "lk-room-1" },
    });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_remove_member", {
      p_room_id: "room-1",
      p_user_id: "user-1",
    });
  });

  it("mappt fehlendes LiveKit-Ziel aus chat_remove_member als null", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: [{ room_id: "room-1", livekit_room: null }],
      error: null,
    });

    await expect(chatRemoveMember("room-1", "user-2")).resolves.toEqual({
      ok: true,
      data: { roomId: "room-1", livekitRoom: null },
    });
  });
});
