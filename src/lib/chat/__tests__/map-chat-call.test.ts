/** @vitest-environment node */
import { describe, expect, it } from "vitest";

import {
  ChatCallParticipantMappingError,
  mapChatCall,
  mapChatCallParticipant,
} from "../map-chat-rpc";

const CALL_ID = "11111111-1111-4111-8111-111111111111";
const ROOM_ID = "22222222-2222-4222-8222-222222222222";
const USER_CALLER = "33333333-3333-4333-8333-333333333333";
const USER_CALLEE = "44444444-4444-4444-8444-444444444444";

const completeCallRow = {
  id: CALL_ID,
  room_id: ROOM_ID,
  livekit_room: "lk-room-1",
  status: "active",
  started_at: "2026-09-20T10:00:01.000Z",
  ended_at: null,
  ended_reason: null,
  created_at: "2026-09-20T10:00:00.000Z",
  room_kind: "group",
  room_title: "Team Chat",
  initiated_by: USER_CALLER,
  initiator_name: "Caller",
  media_mode: "video",
  participants: [
    {
      user_id: USER_CALLER,
      display_name: "Caller",
      state: "joined",
      invited_at: "2026-09-20T10:00:00.000Z",
      joined_at: "2026-09-20T10:00:00.500Z",
      left_at: null,
      last_seen_at: "2026-09-20T10:00:01.000Z",
    },
    {
      user_id: USER_CALLEE,
      display_name: "Callee",
      state: "invited",
      invited_at: "2026-09-20T10:00:00.000Z",
      joined_at: null,
      left_at: null,
      last_seen_at: null,
    },
  ],
};

describe("mapChatCallParticipant", () => {
  it("mappt snake_case Participant-Zeilen", () => {
    expect(
      mapChatCallParticipant({
        user_id: USER_CALLER,
        display_name: "Alice",
        state: "joined",
        invited_at: "2026-09-20T10:00:00.000Z",
        joined_at: "2026-09-20T10:00:01.000Z",
        left_at: null,
        last_seen_at: "2026-09-20T10:00:02.000Z",
      }),
    ).toEqual({
      userId: USER_CALLER,
      displayName: "Alice",
      state: "joined",
      invitedAt: "2026-09-20T10:00:00.000Z",
      joinedAt: "2026-09-20T10:00:01.000Z",
      leftAt: null,
      lastSeenAt: "2026-09-20T10:00:02.000Z",
    });
  });

  it("wirft bei ungültiger user_id oder invited_at", () => {
    expect(() =>
      mapChatCallParticipant({
        user_id: { bad: true },
        invited_at: "2026-09-20T10:00:00.000Z",
      }),
    ).toThrow(ChatCallParticipantMappingError);

    expect(() =>
      mapChatCallParticipant({
        user_id: USER_CALLER,
        invited_at: "not-a-date",
      }),
    ).toThrow(ChatCallParticipantMappingError);

    expect(() =>
      mapChatCallParticipant({
        user_id: "user-1",
        invited_at: "2026-09-20T10:00:00.000Z",
      }),
    ).toThrow(ChatCallParticipantMappingError);
  });
});

describe("mapChatCall", () => {
  it("mappt vollständige Group-Call-RPC-Zeilen mit zwei Participants", () => {
    const mapped = mapChatCall(completeCallRow);

    expect(mapped).toMatchObject({
      callId: CALL_ID,
      roomId: ROOM_ID,
      livekitRoom: "lk-room-1",
      status: "active",
      startedAt: "2026-09-20T10:00:01.000Z",
      endedAt: null,
      endedReason: null,
      createdAt: "2026-09-20T10:00:00.000Z",
      roomKind: "group",
      roomTitle: "Team Chat",
      initiatedBy: USER_CALLER,
      initiatorName: "Caller",
      mediaMode: "video",
      callerId: USER_CALLER,
      callerName: "Caller",
      calleeId: USER_CALLEE,
      calleeName: "Callee",
    });
    expect(mapped.participants).toHaveLength(2);
    expect(mapped.participants[1].state).toBe("invited");
  });

  it("akzeptiert participants als JSON-String", () => {
    const mapped = mapChatCall({
      ...completeCallRow,
      participants: JSON.stringify(completeCallRow.participants),
    });

    expect(mapped.participants).toHaveLength(2);
    expect(mapped.calleeId).toBe(USER_CALLEE);
  });

  it("filtert malformed participants vollständig aus dem Array", () => {
    const mapped = mapChatCall({
      ...completeCallRow,
      participants: [
        completeCallRow.participants[0],
        "primitive",
        42,
        null,
        { user_id: { bad: true }, invited_at: "2026-09-20T10:00:00.000Z" },
        { user_id: USER_CALLEE, invited_at: "not-a-date" },
        { user_id: "user-2", invited_at: "2026-09-20T10:00:00.000Z" },
        {
          user_id: USER_CALLEE,
          display_name: "Callee",
          state: "invited",
          invited_at: "2026-09-20T10:00:00.000Z",
          joined_at: null,
          left_at: null,
          last_seen_at: null,
        },
      ],
    });

    expect(mapped.participants).toHaveLength(2);
    expect(mapped.participants.map((entry) => entry.userId)).toEqual([USER_CALLER, USER_CALLEE]);
  });

  it("mappt leere oder fehlerhafte participants zu []", () => {
    expect(mapChatCall({ ...completeCallRow, participants: null }).participants).toEqual([]);
    expect(mapChatCall({ ...completeCallRow, participants: "not-json" }).participants).toEqual([]);
    expect(mapChatCall({ ...completeCallRow, participants: { bad: true } }).participants).toEqual(
      [],
    );
    expect(mapChatCall({ ...completeCallRow, participants: "[]" }).participants).toEqual([]);
  });

  it("normalisiert Legacy-Status missed/rejected zu ended", () => {
    expect(mapChatCall({ ...completeCallRow, status: "missed", participants: [] }).status).toBe(
      "ended",
    );
    expect(mapChatCall({ ...completeCallRow, status: "rejected", participants: [] }).status).toBe(
      "ended",
    );
  });

  it("normalisiert null/garbage Call-Status sicher zu failed", () => {
    expect(mapChatCall({ ...completeCallRow, status: null, participants: [] }).status).toBe(
      "failed",
    );
    expect(mapChatCall({ ...completeCallRow, status: "garbage", participants: [] }).status).toBe(
      "failed",
    );
    expect(mapChatCall({ ...completeCallRow, status: "ringing", participants: [] }).status).toBe(
      "ringing",
    );
  });

  it("normalisiert null timestamps und ungültige enums", () => {
    const mapped = mapChatCall({
      ...completeCallRow,
      started_at: null,
      ended_at: null,
      status: "missed",
      media_mode: "hd",
      room_kind: "channel",
      participants: [],
    });

    expect(mapped.startedAt).toBeNull();
    expect(mapped.endedAt).toBeNull();
    expect(mapped.status).toBe("ended");
    expect(mapped.mediaMode).toBe("audio");
    expect(mapped.roomKind).toBe("dm");
    expect(mapped.participants).toEqual([]);
    expect(mapped.calleeId).toBe("");
    expect(mapped.calleeName).toBe("");
  });

  it("setzt roomTitle für DM auf null und für Gruppen auf Fallback", () => {
    expect(
      mapChatCall({
        ...completeCallRow,
        room_kind: "dm",
        room_title: "   ",
      }).roomTitle,
    ).toBeNull();

    expect(
      mapChatCall({
        ...completeCallRow,
        room_kind: "group",
        room_title: "",
      }).roomTitle,
    ).toBe("Group");
  });

  it("leitet Legacy-Aliase aus initiatedBy und dem ersten anderen Participant ab", () => {
    const mapped = mapChatCall({
      ...completeCallRow,
      initiated_by: USER_CALLER,
      initiator_name: "Caller",
      participants: [
        {
          user_id: USER_CALLER,
          display_name: "Caller",
          state: "joined",
          invited_at: "2026-09-20T10:00:00.000Z",
          joined_at: null,
          left_at: null,
          last_seen_at: null,
        },
        {
          user_id: USER_CALLEE,
          display_name: "Callee",
          state: "invited",
          invited_at: "2026-09-20T10:00:00.000Z",
          joined_at: null,
          left_at: null,
          last_seen_at: null,
        },
      ],
    });

    expect(mapped.callerId).toBe(USER_CALLER);
    expect(mapped.callerName).toBe("Caller");
    expect(mapped.calleeId).toBe(USER_CALLEE);
    expect(mapped.calleeName).toBe("Callee");
  });

  it("ignoriert entfernte caller_* und callee_* Spalten", () => {
    const mapped = mapChatCall({
      ...completeCallRow,
      caller_id: "legacy-caller",
      callee_id: "legacy-callee",
      caller_name: "Legacy Caller",
      callee_name: "Legacy Callee",
      initiated_by: USER_CALLER,
      initiator_name: "Caller",
    });

    expect(mapped.callerId).toBe(USER_CALLER);
    expect(mapped.calleeId).toBe(USER_CALLEE);
    expect(mapped.callerName).toBe("Caller");
    expect(mapped.calleeName).toBe("Callee");
  });
});
