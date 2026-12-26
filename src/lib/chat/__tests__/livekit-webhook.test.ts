import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertLivekitConfigured: vi.fn(),
  createServiceRoleClient: vi.fn(),
  receive: vi.fn(),
  receiverConstructor: vi.fn(),
  rpc: vi.fn(),
  attemptQueuedLivekitRemoval: vi.fn(async () => ({ status: "removed" as const })),
  removeLivekitParticipant: vi.fn(async () => undefined),
}));

vi.mock("livekit-server-sdk", () => ({
  WebhookReceiver: class MockWebhookReceiver {
    constructor(apiKey: string, apiSecret: string) {
      mocks.receiverConstructor(apiKey, apiSecret);
    }

    receive(rawBody: string, authorizationHeader?: string) {
      return mocks.receive(rawBody, authorizationHeader);
    }
  },
}));

vi.mock("@/lib/chat/livekit-config.server", () => ({
  assertLivekitConfigured: mocks.assertLivekitConfigured,
}));

vi.mock("@/lib/database/server", () => ({
  createServiceRoleClient: mocks.createServiceRoleClient,
}));
vi.mock("@/lib/chat/livekit-removal-queue.server", () => ({
  attemptQueuedLivekitRemoval: mocks.attemptQueuedLivekitRemoval,
}));
vi.mock("@/lib/chat/livekit-room-service.server", () => ({
  removeLivekitParticipant: mocks.removeLivekitParticipant,
}));

import { POST } from "@/app/api/livekit/webhook/route";
import {
  handleLivekitWebhookEvent,
  receiveLivekitWebhook,
} from "@/lib/chat/livekit-webhook.server";
import type { WebhookEvent } from "livekit-server-sdk";

const CALL_ID = "0f1e2d3c-4b5a-4678-9abc-def012345678";
const LIVEKIT_ROOM = `easyerp-call-${CALL_ID}`;
const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;
const MAX_AUTHORIZATION_LENGTH = 4096;

function mockJwt(header: Record<string, unknown> = { alg: "HS256" }): string {
  return [
    Buffer.from(JSON.stringify(header), "utf8").toString("base64url"),
    Buffer.from('{"iss":"test"}', "utf8").toString("base64url"),
    "mock-signature",
  ].join(".");
}

const MOCK_VALID_JWT = mockJwt();

function webhookEvent(
  event: WebhookEvent["event"],
  roomName?: string,
  participantIdentity?: string,
): WebhookEvent {
  return {
    event,
    room: roomName ? { name: roomName } : undefined,
    participant: participantIdentity
      ? { identity: participantIdentity }
      : undefined,
  } as WebhookEvent;
}

function webhookRequest(
  body: string,
  authorizationHeader?: string,
): Request {
  return new Request("http://localhost/api/livekit/webhook", {
    method: "POST",
    headers: authorizationHeader
      ? { authorization: authorizationHeader }
      : undefined,
    body,
  });
}

function streamingWebhookRequest(input: {
  chunks: Uint8Array[];
  authorizationHeader?: string;
  contentLength?: number;
}): { request: Request; cancel: ReturnType<typeof vi.fn> } {
  const cancel = vi.fn();
  let chunkIndex = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = input.chunks[chunkIndex];
      if (chunk) {
        chunkIndex += 1;
        controller.enqueue(chunk);
        return;
      }
      controller.close();
    },
    cancel,
  });
  const headers = new Headers();
  if (input.authorizationHeader) {
    headers.set("authorization", input.authorizationHeader);
  }
  if (input.contentLength !== undefined) {
    headers.set("content-length", String(input.contentLength));
  }

  const request = new Request("http://localhost/api/livekit/webhook", {
    method: "POST",
    headers,
    body,
    duplex: "half",
  } as RequestInit & { duplex: "half" });

  return { request, cancel };
}

describe("receiveLivekitWebhook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertLivekitConfigured.mockReturnValue({
      apiKey: "livekit-api-key",
      apiSecret: "livekit-api-secret",
      wsUrl: "wss://rtc.example.test",
      healthUrl: "http://127.0.0.1:7880",
    });
  });

  it("verifies the unchanged raw body and authorization header with the configured SDK receiver", async () => {
    const rawBody = '{\n  "event": "room_started" \n}\n';
    const event = webhookEvent("room_started");
    mocks.receive.mockResolvedValue(event);

    await expect(
      receiveLivekitWebhook({
        rawBody,
        authorizationHeader: MOCK_VALID_JWT,
      }),
    ).resolves.toBe(event);

    expect(mocks.receiverConstructor).toHaveBeenCalledWith(
      "livekit-api-key",
      "livekit-api-secret",
    );
    expect(mocks.receive).toHaveBeenCalledWith(rawBody, MOCK_VALID_JWT);
  });
});

describe("handleLivekitWebhookEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: CALL_ID, error: null });
    mocks.attemptQueuedLivekitRemoval.mockResolvedValue({ status: "removed" });
    mocks.createServiceRoleClient.mockResolvedValue({ rpc: mocks.rpc });
  });

  it("finishes a valid EasyERP call through the service-role RPC", async () => {
    await handleLivekitWebhookEvent(
      webhookEvent("room_finished", LIVEKIT_ROOM),
    );

    expect(mocks.createServiceRoleClient).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "chat_call_webhook_room_finished",
      {
        p_livekit_room: LIVEKIT_ROOM,
        p_reason: "livekit_room_finished",
      },
    );
  });

  it.each([
    "other-room",
    "easyerp-call-not-a-uuid",
    "easyerp-call-0F1E2D3C-4B5A-4678-9ABC-DEF012345678",
    "easyerp-call-0f1e2d3c-4b5a-4678-9abc-def012345678-extra",
  ])("ignores invalid room name %s", async (roomName) => {
    await handleLivekitWebhookEvent(webhookEvent("room_finished", roomName));

    expect(mocks.createServiceRoleClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it.each([
    "room_started",
    "participant_connection_aborted",
    "track_published",
  ] satisfies WebhookEvent["event"][])(
    "safely ignores non-authoritative event %s",
    async (event) => {
      await handleLivekitWebhookEvent(webhookEvent(event, LIVEKIT_ROOM));

      expect(mocks.createServiceRoleClient).not.toHaveBeenCalled();
      expect(mocks.rpc).not.toHaveBeenCalled();
    },
  );

  it("lässt einen autorisierten joined Participant verbunden", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });

    await handleLivekitWebhookEvent(
      webhookEvent("participant_joined", LIVEKIT_ROOM, CALL_ID),
    );

    expect(mocks.rpc).toHaveBeenCalledWith(
      "chat_call_webhook_participant_joined",
      {
        p_livekit_room: LIVEKIT_ROOM,
        p_user_id: CALL_ID,
      },
    );
    expect(mocks.attemptQueuedLivekitRemoval).not.toHaveBeenCalled();
  });

  it("entfernt einen unauthorized Rejoin sofort über die dauerhafte Queue", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });

    await handleLivekitWebhookEvent(
      webhookEvent("participant_joined", LIVEKIT_ROOM, CALL_ID),
    );

    expect(mocks.attemptQueuedLivekitRemoval).toHaveBeenCalledWith(
      LIVEKIT_ROOM,
      CALL_ID,
    );
  });

  it("entfernt eine nicht als UUID nutzbare Identity direkt", async () => {
    await handleLivekitWebhookEvent(
      webhookEvent("participant_joined", LIVEKIT_ROOM, "foreign-identity"),
    );

    expect(mocks.removeLivekitParticipant).toHaveBeenCalledWith(
      LIVEKIT_ROOM,
      "foreign-identity",
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("markiert participant_left nur über die Service-Role-RPC", async () => {
    await handleLivekitWebhookEvent(
      webhookEvent("participant_left", LIVEKIT_ROOM, CALL_ID),
    );

    expect(mocks.createServiceRoleClient).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "chat_call_webhook_participant_left",
      {
        p_livekit_room: LIVEKIT_ROOM,
        p_user_id: CALL_ID,
      },
    );
  });

  it.each([
    ["missing identity", undefined],
    ["non UUID identity", "participant-from-untrusted-payload"],
    ["uppercase UUID identity", CALL_ID.toUpperCase()],
  ])("ignoriert participant_left mit %s", async (_label, identity) => {
    await handleLivekitWebhookEvent(
      webhookEvent("participant_left", LIVEKIT_ROOM, identity),
    );

    expect(mocks.createServiceRoleClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("normalizes database errors without leaking their details", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "database-secret-detail" },
    });

    await expect(
      handleLivekitWebhookEvent(
        webhookEvent("room_finished", LIVEKIT_ROOM),
      ),
    ).rejects.toThrow("livekit_webhook_rpc_failed");
  });
});

describe("POST /api/livekit/webhook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.receive.mockReset();
    mocks.assertLivekitConfigured.mockReturnValue({
      apiKey: "livekit-api-key",
      apiSecret: "livekit-api-secret",
      wsUrl: "wss://rtc.example.test",
      healthUrl: "http://127.0.0.1:7880",
    });
    mocks.rpc.mockResolvedValue({ data: CALL_ID, error: null });
    mocks.attemptQueuedLivekitRemoval.mockResolvedValue({ status: "removed" });
    mocks.createServiceRoleClient.mockResolvedValue({ rpc: mocks.rpc });
  });

  it("returns 401 for a missing authorization header without details", async () => {
    const response = await POST(webhookRequest('{"event":"room_started"}'));
    const responseBody = await response.text();

    expect(response.status).toBe(401);
    expect(responseBody).toBe("");
    expect(responseBody).not.toContain("livekit-api-secret");
    expect(mocks.assertLivekitConfigured).not.toHaveBeenCalled();
  });

  it("returns 401 for an invalid signature without leaking verification details", async () => {
    mocks.receive.mockRejectedValue(
      Object.assign(
        new Error("JWT signed with livekit-api-secret is invalid"),
        { code: "ERR_JWS_SIGNATURE_VERIFICATION_FAILED" },
      ),
    );

    const response = await POST(
      webhookRequest('{"event":"room_started"}', MOCK_VALID_JWT),
    );
    const responseBody = await response.text();

    expect(response.status).toBe(401);
    expect(responseBody).not.toContain(MOCK_VALID_JWT);
    expect(responseBody).not.toContain("livekit-api-secret");
    expect(responseBody).not.toContain("JWT");
  });

  it("returns 401 for a body checksum mismatch", async () => {
    mocks.receive.mockRejectedValue(
      new Error("sha256 checksum of body does not match"),
    );

    const response = await POST(
      webhookRequest('{"event":"room_started"}', MOCK_VALID_JWT),
    );

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
  });

  it("returns 400 for malformed JSON before invoking the SDK receiver", async () => {
    const response = await POST(webhookRequest("{", MOCK_VALID_JWT));

    expect(response.status).toBe(400);
    expect(await response.text()).toBe("");
    expect(mocks.receive).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed UTF-8 before invoking the SDK receiver", async () => {
    const { request } = streamingWebhookRequest({
      chunks: [new Uint8Array([0xc3, 0x28])],
      authorizationHeader: MOCK_VALID_JWT,
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(await response.text()).toBe("");
    expect(mocks.receive).not.toHaveBeenCalled();
  });

  it("returns 500 for invalid LiveKit configuration without leaking details", async () => {
    mocks.assertLivekitConfigured.mockImplementation(() => {
      throw new Error("livekit_unconfigured: livekit-api-secret");
    });

    const response = await POST(
      webhookRequest('{"event":"room_started"}', MOCK_VALID_JWT),
    );

    expect(response.status).toBe(500);
    expect(await response.text()).toBe("");
    expect(mocks.receive).not.toHaveBeenCalled();
  });

  it("returns 401 for any receiver error without leaking details", async () => {
    mocks.receive.mockRejectedValue(
      new Error("unexpected SDK failure: livekit-api-secret"),
    );

    const response = await POST(
      webhookRequest('{"event":"room_started"}', MOCK_VALID_JWT),
    );

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
  });

  it.each([
    ["unknown crit", { alg: "HS256", crit: ["unknown"] }],
    ["jku", { alg: "HS256", jku: "https://attacker.invalid/jwks" }],
    ["x5u", { alg: "HS256", x5u: "https://attacker.invalid/cert" }],
    ["jwk", { alg: "HS256", jwk: { kty: "oct", k: "attacker" } }],
  ])("returns 401 for a JOSE header containing %s", async (_name, header) => {
    const response = await POST(
      webhookRequest('{"event":"room_started"}', mockJwt(header)),
    );

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect(mocks.receive).not.toHaveBeenCalled();
  });

  it("returns 401 for an asymmetric JWT algorithm", async () => {
    const response = await POST(
      webhookRequest(
        '{"event":"room_started"}',
        mockJwt({ alg: "RS256", typ: "JWT" }),
      ),
    );

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect(mocks.receive).not.toHaveBeenCalled();
  });

  it("returns 401 for an overlong authorization token", async () => {
    const overlongToken = `${MOCK_VALID_JWT}${"a".repeat(MAX_AUTHORIZATION_LENGTH)}`;
    const response = await POST(
      webhookRequest('{"event":"room_started"}', overlongToken),
    );

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect(mocks.receive).not.toHaveBeenCalled();
  });

  it("returns 401 for a malformed JWT", async () => {
    const response = await POST(
      webhookRequest('{"event":"room_started"}', "not.a-jwt"),
    );

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect(mocks.receive).not.toHaveBeenCalled();
  });

  it("returns 413 and cancels a body rejected by Content-Length", async () => {
    const { request, cancel } = streamingWebhookRequest({
      chunks: [new TextEncoder().encode('{"event":"room_started"}')],
      authorizationHeader: MOCK_VALID_JWT,
      contentLength: MAX_WEBHOOK_BODY_BYTES + 1,
    });

    const response = await POST(request);

    expect(response.status).toBe(413);
    expect(await response.text()).toBe("");
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(mocks.receive).not.toHaveBeenCalled();
  });

  it("returns 413 and cancels a chunked body once the stream exceeds the limit", async () => {
    const { request, cancel } = streamingWebhookRequest({
      chunks: [
        new Uint8Array(MAX_WEBHOOK_BODY_BYTES),
        new Uint8Array([0x20]),
      ],
      authorizationHeader: MOCK_VALID_JWT,
    });

    const response = await POST(request);

    expect(response.status).toBe(413);
    expect(await response.text()).toBe("");
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(mocks.receive).not.toHaveBeenCalled();
  });

  it("returns 204 for a valid relevant event and preserves the raw body", async () => {
    const rawBody = `{\n  "event": "room_finished",\n  "room": { "name": "${LIVEKIT_ROOM}" }\n}\n`;
    mocks.receive.mockResolvedValue(
      webhookEvent("room_finished", LIVEKIT_ROOM),
    );

    const response = await POST(webhookRequest(rawBody, MOCK_VALID_JWT));

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(mocks.receive).toHaveBeenCalledWith(rawBody, MOCK_VALID_JWT);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("preserves UTF-8 text exactly across stream chunk boundaries", async () => {
    const rawBody = '{"event":"room_started","id":"Grüße 👋"}\n';
    const encoded = new TextEncoder().encode(rawBody);
    const emojiStart = encoded.indexOf(0xf0);
    const { request } = streamingWebhookRequest({
      chunks: [
        encoded.slice(0, emojiStart + 1),
        encoded.slice(emojiStart + 1),
      ],
      authorizationHeader: MOCK_VALID_JWT,
    });
    mocks.receive.mockResolvedValue(webhookEvent("room_started"));

    const response = await POST(request);

    expect(response.status).toBe(204);
    expect(mocks.receive).toHaveBeenCalledWith(rawBody, MOCK_VALID_JWT);
  });

  it("returns 204 for a valid irrelevant event", async () => {
    mocks.receive.mockResolvedValue(webhookEvent("room_started", LIVEKIT_ROOM));

    const response = await POST(
      webhookRequest('{"event":"room_started"}', MOCK_VALID_JWT),
    );

    expect(response.status).toBe(204);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("returns a detail-free 500 when event handling fails", async () => {
    mocks.receive.mockResolvedValue(
      webhookEvent("room_finished", LIVEKIT_ROOM),
    );
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "database-secret-detail" },
    });

    const response = await POST(
      webhookRequest('{"event":"room_finished"}', MOCK_VALID_JWT),
    );
    const responseBody = await response.text();

    expect(response.status).toBe(500);
    expect(responseBody).not.toContain("database-secret-detail");
    expect(responseBody).not.toContain(MOCK_VALID_JWT);
  });
});
