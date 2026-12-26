import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

type RpcResult =
  | { ok: true; data: string }
  | { ok: false; error: string };

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(async (): Promise<{
    data: { user: { id: string } | null };
  }> => ({ data: { user: { id: "user-1" } } })),
  chatCallLeave: vi.fn(async (): Promise<RpcResult> => ({
    ok: true,
    data: "call-id",
  })),
  chatCallHeartbeat: vi.fn(async (): Promise<RpcResult> => ({
    ok: true,
    data: "seen-at",
  })),
}));

vi.mock("@/lib/database/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock("@/lib/chat/chat.server", () => ({
  chatCallLeave: mocks.chatCallLeave,
  chatCallHeartbeat: mocks.chatCallHeartbeat,
}));

import { POST as heartbeatPOST } from "../heartbeat/route";
import { POST as hangupPOST } from "../hangup/route";
import { POST as leavePOST } from "../leave/route";

const CALL_ID = "11111111-1111-4111-8111-111111111111";

function jsonRequest(path: string, body: unknown): NextRequest {
  return new NextRequest(`https://app.test${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function streamedRequest(
  path: string,
  chunks: Uint8Array[],
  onCancel = vi.fn(),
): { request: NextRequest; onCancel: ReturnType<typeof vi.fn> } {
  let index = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < chunks.length) {
        controller.enqueue(chunks[index]);
        index += 1;
        return;
      }
      controller.close();
    },
    cancel: onCancel,
  });
  const request = new NextRequest(`https://app.test${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body,
    duplex: "half",
  } as RequestInit & { duplex: "half" });
  return { request, onCancel };
}

describe("chat call mutation routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mocks.chatCallLeave.mockResolvedValue({ ok: true, data: CALL_ID });
    mocks.chatCallHeartbeat.mockResolvedValue({
      ok: true,
      data: "2026-09-21T00:00:00Z",
    });
  });

  it.each([
    ["/api/chat/calls/leave", leavePOST],
    ["/api/chat/calls/heartbeat", heartbeatPOST],
  ] as const)("%s verlangt eine Session", async (path, handler) => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const response = await handler(jsonRequest(path, { callId: CALL_ID }));

    expect(response.status).toBe(401);
    expect(mocks.chatCallLeave).not.toHaveBeenCalled();
    expect(mocks.chatCallHeartbeat).not.toHaveBeenCalled();
  });

  it.each([
    ["ungültiges JSON", "{", { "Content-Type": "application/json" }],
    ["falschen Content-Type", JSON.stringify({ callId: CALL_ID }), { "Content-Type": "text/plain" }],
    ["zusätzliche Felder", JSON.stringify({ callId: CALL_ID, roomId: "x" }), { "Content-Type": "application/json" }],
    ["ungültige callId", JSON.stringify({ callId: "not-a-uuid" }), { "Content-Type": "application/json" }],
  ])("Leave liefert 400 für %s", async (_label, body, headers) => {
    const response = await leavePOST(new NextRequest(
      "https://app.test/api/chat/calls/leave",
      { method: "POST", headers, body },
    ));

    expect(response.status).toBe(400);
    expect(mocks.chatCallLeave).not.toHaveBeenCalled();
  });

  it("begrenzt den JSON-Body", async () => {
    const response = await leavePOST(jsonRequest(
      "/api/chat/calls/leave",
      { callId: CALL_ID, padding: "x".repeat(2048) },
    ));

    expect(response.status).toBe(413);
    expect(mocks.chatCallLeave).not.toHaveBeenCalled();
  });

  it.each([
    ["/api/chat/calls/leave", leavePOST, mocks.chatCallLeave],
    ["/api/chat/calls/heartbeat", heartbeatPOST, mocks.chatCallHeartbeat],
  ] as const)("begrenzt chunked %s beim Streamen und bricht den Body ab", async (
    path,
    handler,
    mutation,
  ) => {
    const { request, onCancel } = streamedRequest(path, [
      new Uint8Array(400),
      new Uint8Array(200),
      new Uint8Array(1),
    ]);

    const response = await handler(request);

    expect(response.status).toBe(413);
    expect(onCancel).toHaveBeenCalledOnce();
    expect(mutation).not.toHaveBeenCalled();
  });

  it("lehnt ungültiges UTF-8 ab", async () => {
    const { request } = streamedRequest(
      "/api/chat/calls/leave",
      [new Uint8Array([0xc3, 0x28])],
    );

    const response = await leavePOST(request);

    expect(response.status).toBe(400);
    expect(mocks.chatCallLeave).not.toHaveBeenCalled();
  });

  it("akzeptiert keinen Nicht-UTF-8-Charset-Parameter", async () => {
    const response = await leavePOST(new NextRequest(
      "https://app.test/api/chat/calls/leave",
      {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=iso-8859-1" },
        body: JSON.stringify({ callId: CALL_ID }),
      },
    ));

    expect(response.status).toBe(400);
    expect(mocks.chatCallLeave).not.toHaveBeenCalled();
  });

  it("mappt autorisierte RPC-Fehler auf 422", async () => {
    mocks.chatCallLeave.mockResolvedValue({
      ok: false,
      error: "not_joined",
    });

    const response = await leavePOST(jsonRequest(
      "/api/chat/calls/leave",
      { callId: CALL_ID },
    ));

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "not_joined",
    });
  });

  it("ruft die autorisierte Heartbeat-RPC auf", async () => {
    const response = await heartbeatPOST(jsonRequest(
      "/api/chat/calls/heartbeat",
      { callId: CALL_ID },
    ));

    expect(response.status).toBe(200);
    expect(mocks.chatCallHeartbeat).toHaveBeenCalledWith(CALL_ID);
  });

  it("delegiert /hangup an dieselbe Leave-Implementierung", async () => {
    const response = await hangupPOST(jsonRequest(
      "/api/chat/calls/hangup",
      { callId: CALL_ID },
    ));

    expect(response.status).toBe(200);
    expect(mocks.chatCallLeave).toHaveBeenCalledWith(CALL_ID);
  });
});
