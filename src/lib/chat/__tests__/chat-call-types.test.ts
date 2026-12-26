/** @vitest-environment node */
import { describe, expect, it } from "vitest";

import type { ChatCall, ChatCallGroupFields, ChatCallLegacyFields } from "../chat-call-types";

const legacyFields: ChatCallLegacyFields = {
  callerId: "user-caller",
  calleeId: "user-callee",
  callerName: "Caller",
  calleeName: "Callee",
};

const groupFields: ChatCallGroupFields = {
  roomKind: "group",
  roomTitle: "Team Chat",
  initiatedBy: "user-caller",
  initiatorName: "Caller",
  mediaMode: "video",
  participants: [
    {
      userId: "user-callee",
      displayName: "Callee",
      state: "invited",
      invitedAt: "2026-09-20T10:00:00.000Z",
      joinedAt: null,
      leftAt: null,
      lastSeenAt: null,
    },
  ],
};

describe("chat-call-types transition", () => {
  it("lässt Legacy-RPC-Mapping ohne Group-Felder typisieren", () => {
    const legacyCall: ChatCall = {
      callId: "call-legacy",
      roomId: "room-dm",
      livekitRoom: "easyerp-call-call-legacy",
      status: "ringing",
      startedAt: null,
      endedAt: null,
      endedReason: null,
      createdAt: "2026-09-20T10:00:00.000Z",
      ...legacyFields,
    };

    expect(legacyCall.callerName).toBe("Caller");
    expect(legacyCall.participants).toBeUndefined();
  });

  it("trägt Legacy- und Group-Felder gleichzeitig in einem Call", () => {
    const groupCall: ChatCall = {
      callId: "call-group",
      roomId: "room-group",
      livekitRoom: "easyerp-call-call-group",
      status: "active",
      startedAt: "2026-09-20T10:00:01.000Z",
      endedAt: null,
      endedReason: null,
      createdAt: "2026-09-20T10:00:00.000Z",
      ...legacyFields,
      ...groupFields,
    };

    expect(groupCall.callerId).toBe(groupCall.initiatedBy);
    expect(groupCall.participants).toHaveLength(1);
    expect(groupCall.roomKind).toBe("group");
  });

  it("spiegelt map-chat-rpc snake_case Fixture als Legacy-Call", () => {
    const row = {
      id: "call-rpc",
      room_id: "room-rpc",
      caller_id: "user-1",
      callee_id: "user-2",
      livekit_room: "easyerp-call-call-rpc",
      status: "ringing",
      started_at: null,
      ended_at: null,
      ended_reason: null,
      created_at: "2026-09-20T10:00:00.000Z",
      caller_name: "Ich",
      callee_name: "Peer",
    };

    const mappedCall: ChatCall = {
      callId: String(row.id),
      roomId: String(row.room_id),
      callerId: String(row.caller_id),
      calleeId: String(row.callee_id),
      livekitRoom: String(row.livekit_room),
      status: row.status,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      endedReason: row.ended_reason,
      createdAt: String(row.created_at),
      callerName: String(row.caller_name),
      calleeName: String(row.callee_name),
    };

    expect(mappedCall.calleeName).toBe("Peer");
  });
});
