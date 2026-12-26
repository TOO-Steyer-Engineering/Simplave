import { describe, expect, it } from "vitest";
import type { ChatCall, ChatCallParticipant } from "../chat-call-types";
import {
  CHAT_CALL_HEARTBEAT_MS,
  CHAT_CALL_MAX_JOINED,
  CHAT_CALL_RING_TIMEOUT_MS,
  callEventBody,
  canJoinCall,
  isBusyStatus,
  isTerminalStatus,
  joinedCount,
  livekitRoomName,
  ringTimedOut,
} from "../chat-call-state";

describe("chat-call-state", () => {
  it("busy nur ringing und active", () => {
    expect(isBusyStatus("ringing")).toBe(true);
    expect(isBusyStatus("active")).toBe(true);
    expect(isBusyStatus("ended")).toBe(false);
  });

  it("terminal und Event-Body", () => {
    expect(isTerminalStatus("missed")).toBe(true);
    expect(callEventBody("missed")).toBe("missed");
    expect(callEventBody("ringing")).toBeNull();
  });

  it("Timeout nach 30s", () => {
    expect(CHAT_CALL_RING_TIMEOUT_MS).toBe(30_000);
    expect(ringTimedOut("2026-09-09T10:00:00.000Z", Date.parse("2026-09-09T10:00:31.000Z"))).toBe(true);
    expect(ringTimedOut("2026-09-09T10:00:00.000Z", Date.parse("2026-09-09T10:00:10.000Z"))).toBe(false);
  });

  it("LiveKit-Raumname", () => {
    expect(livekitRoomName("abc")).toBe("easyerp-call-abc");
  });

  it("zählt joined-Teilnehmer und erzwingt Limit 16", () => {
    const participants: ChatCallParticipant[] = Array.from({ length: 16 }, (_, index) => ({
      userId: `user-${index}`,
      displayName: `User ${index}`,
      state: "joined",
      invitedAt: "2026-09-20T10:00:00.000Z",
      joinedAt: "2026-09-20T10:00:01.000Z",
      leftAt: null,
      lastSeenAt: null,
    }));
    expect(joinedCount(participants)).toBe(16);
    expect(CHAT_CALL_MAX_JOINED).toBe(16);
    expect(CHAT_CALL_HEARTBEAT_MS).toBe(15_000);
  });

  it("canJoinCall nur bei ringing/active, invited und unter Limit", () => {
    const baseCall: ChatCall = {
      callId: "call-1",
      roomId: "room-1",
      callerId: "initiator",
      calleeId: "invitee",
      callerName: "Initiator",
      calleeName: "Invitee",
      roomKind: "group",
      roomTitle: "Team",
      initiatedBy: "initiator",
      initiatorName: "Initiator",
      mediaMode: "audio",
      livekitRoom: "easyerp-call-call-1",
      status: "ringing",
      startedAt: null,
      endedAt: null,
      endedReason: null,
      createdAt: "2026-09-20T10:00:00.000Z",
      participants: [
        {
          userId: "invitee",
          displayName: "Invitee",
          state: "invited",
          invitedAt: "2026-09-20T10:00:00.000Z",
          joinedAt: null,
          leftAt: null,
          lastSeenAt: null,
        },
      ],
    };

    expect(canJoinCall(baseCall, "invitee")).toBe(true);
    expect(canJoinCall({ ...baseCall, status: "active" }, "invitee")).toBe(true);
    expect(canJoinCall({ ...baseCall, status: "ended" }, "invitee")).toBe(false);
    expect(canJoinCall({ ...baseCall, status: "failed" }, "invitee")).toBe(false);
    expect(canJoinCall(baseCall, "stranger")).toBe(false);

    for (const state of ["declined", "left", "missed"] as const) {
      expect(
        canJoinCall(
          {
            ...baseCall,
            participants: [{ ...baseCall.participants![0], state }],
          },
          "invitee",
        ),
      ).toBe(false);
    }

    expect(
      canJoinCall(
        {
          ...baseCall,
          participants: [
            ...Array.from({ length: 16 }, (_, index) => ({
              userId: `joined-${index}`,
              displayName: `Joined ${index}`,
              state: "joined" as const,
              invitedAt: "2026-09-20T10:00:00.000Z",
              joinedAt: "2026-09-20T10:00:01.000Z",
              leftAt: null,
              lastSeenAt: null,
            })),
            {
              userId: "invitee",
              displayName: "Invitee",
              state: "invited",
              invitedAt: "2026-09-20T10:00:00.000Z",
              joinedAt: null,
              leftAt: null,
              lastSeenAt: null,
            },
          ],
        },
        "invitee",
      ),
    ).toBe(false);
  });

  it("behält Legacy-Status missed/rejected in Terminal-Guards", () => {
    expect(isTerminalStatus("missed")).toBe(true);
    expect(isTerminalStatus("rejected")).toBe(true);
    expect(callEventBody("rejected")).toBe("rejected");
  });
});
