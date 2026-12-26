import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  createServiceRoleClient: vi.fn(),
  removeLivekitParticipant: vi.fn(async () => undefined),
}));

vi.mock("@/lib/database/server", () => ({
  createServiceRoleClient: mocks.createServiceRoleClient,
}));
vi.mock("@/lib/chat/livekit-room-service.server", () => ({
  removeLivekitParticipant: mocks.removeLivekitParticipant,
}));

import {
  ackLivekitRemoval,
  attemptQueuedLivekitRemoval,
  listDueLivekitRemovals,
  retryLivekitRemoval,
} from "@/lib/chat/livekit-removal-queue.server";

const LIVEKIT_ROOM = "easyerp-call-0f1e2d3c-4b5a-4678-9abc-def012345678";
const USER_ID = "11111111-1111-4111-8111-111111111111";

describe("LiveKit removal queue service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createServiceRoleClient.mockResolvedValue({ rpc: mocks.rpc });
    mocks.removeLivekitParticipant.mockResolvedValue(undefined);
  });

  it("listet begrenzt fällige Queue-Ziele", async () => {
    mocks.rpc.mockResolvedValue({
      data: [{
        livekit_room: LIVEKIT_ROOM,
        user_id: USER_ID,
        attempts: 2,
      }],
      error: null,
    });

    await expect(listDueLivekitRemovals(20)).resolves.toEqual([{
      livekitRoom: LIVEKIT_ROOM,
      userId: USER_ID,
      attempts: 2,
    }]);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "chat_livekit_removal_list_due",
      { p_limit: 20 },
    );
  });

  it("bestätigt erfolgreiche Removals über die Ack-RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });

    await expect(
      ackLivekitRemoval(LIVEKIT_ROOM, USER_ID),
    ).resolves.toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("chat_livekit_removal_ack", {
      p_livekit_room: LIVEKIT_ROOM,
      p_user_id: USER_ID,
    });
  });

  it("plant Fehler nur mit normalisiertem Code neu", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });

    await expect(
      retryLivekitRemoval(LIVEKIT_ROOM, USER_ID, "unavailable"),
    ).resolves.toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("chat_livekit_removal_retry", {
      p_livekit_room: LIVEKIT_ROOM,
      p_user_id: USER_ID,
      p_error_code: "unavailable",
    });
  });

  it("entfernt sofort und bestätigt Queue-Erfolg", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });

    await expect(
      attemptQueuedLivekitRemoval(LIVEKIT_ROOM, USER_ID),
    ).resolves.toEqual({ status: "removed" });
    expect(mocks.removeLivekitParticipant).toHaveBeenCalledWith(
      LIVEKIT_ROOM,
      USER_ID,
    );
    expect(mocks.rpc).toHaveBeenCalledWith("chat_livekit_removal_ack", {
      p_livekit_room: LIVEKIT_ROOM,
      p_user_id: USER_ID,
    });
  });

  it("behält Queue-Eintrag und plant begrenzt neu wenn der Kick fehlschlägt", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.removeLivekitParticipant.mockRejectedValue(
      Object.assign(new Error("secret upstream detail"), {
        code: "unavailable",
      }),
    );
    mocks.rpc.mockResolvedValue({ data: true, error: null });

    await expect(
      attemptQueuedLivekitRemoval(LIVEKIT_ROOM, USER_ID),
    ).resolves.toEqual({ status: "queued" });
    expect(mocks.rpc).toHaveBeenCalledWith("chat_livekit_removal_retry", {
      p_livekit_room: LIVEKIT_ROOM,
      p_user_id: USER_ID,
      p_error_code: "unavailable",
    });
    expect(warn).toHaveBeenCalledWith(
      "[chat/livekit-removal] Entfernung zur Wiederholung eingeplant.",
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret upstream detail");
  });
});
