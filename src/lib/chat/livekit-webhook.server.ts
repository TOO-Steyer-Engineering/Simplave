import "server-only";

import { Buffer } from "node:buffer";
import {
  WebhookReceiver,
  type WebhookEvent,
} from "livekit-server-sdk";

import { assertLivekitConfigured } from "@/lib/chat/livekit-config.server";
import { attemptQueuedLivekitRemoval } from "@/lib/chat/livekit-removal-queue.server";
import { removeLivekitParticipant } from "@/lib/chat/livekit-room-service.server";
import { createServiceRoleClient } from "@/lib/database/server";

const LIVEKIT_CALL_ROOM_PATTERN =
  /^easyerp-call-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const USER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STRICT_USER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ROOM_FINISHED_REASON = "livekit_room_finished";
const MAX_AUTHORIZATION_TOKEN_LENGTH = 4096;
const MAX_JOSE_HEADER_BYTES = 1024;
const BASE64URL_SEGMENT_PATTERN = /^[A-Za-z0-9_-]+$/;
const ALLOWED_JOSE_HEADER_KEYS = new Set(["alg", "typ"]);

export class LivekitWebhookConfigurationError extends Error {
  constructor() {
    super("livekit_webhook_configuration_failed");
    this.name = "LivekitWebhookConfigurationError";
  }
}

export class LivekitWebhookAuthError extends Error {
  constructor() {
    super("livekit_webhook_authentication_failed");
    this.name = "LivekitWebhookAuthError";
  }
}

export class LivekitWebhookPayloadError extends Error {
  constructor() {
    super("livekit_webhook_payload_invalid");
    this.name = "LivekitWebhookPayloadError";
  }
}

function throwLivekitWebhookAuthError(): never {
  throw new LivekitWebhookAuthError();
}

function validateAuthorizationToken(
  authorizationHeader: string | null,
): asserts authorizationHeader is string {
  if (
    !authorizationHeader
    || authorizationHeader.length > MAX_AUTHORIZATION_TOKEN_LENGTH
  ) {
    throwLivekitWebhookAuthError();
  }

  const segments = authorizationHeader.split(".");
  if (
    segments.length !== 3
    || segments.some(
      (segment) => !segment || !BASE64URL_SEGMENT_PATTERN.test(segment),
    )
  ) {
    throwLivekitWebhookAuthError();
  }

  const protectedHeaderSegment = segments[0];
  if (
    protectedHeaderSegment.length
      > Math.ceil((MAX_JOSE_HEADER_BYTES * 4) / 3)
  ) {
    throwLivekitWebhookAuthError();
  }

  let protectedHeaderBytes: Buffer;
  try {
    protectedHeaderBytes = Buffer.from(protectedHeaderSegment, "base64url");
  } catch {
    throwLivekitWebhookAuthError();
  }
  if (
    protectedHeaderBytes.byteLength > MAX_JOSE_HEADER_BYTES
    || protectedHeaderBytes.toString("base64url") !== protectedHeaderSegment
  ) {
    throwLivekitWebhookAuthError();
  }

  let protectedHeader: unknown;
  try {
    const protectedHeaderJson = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(protectedHeaderBytes);
    protectedHeader = JSON.parse(protectedHeaderJson);
  } catch {
    throwLivekitWebhookAuthError();
  }

  if (
    !protectedHeader
    || typeof protectedHeader !== "object"
    || Array.isArray(protectedHeader)
  ) {
    throwLivekitWebhookAuthError();
  }

  const joseHeader = protectedHeader as Record<string, unknown>;
  if (
    Object.keys(joseHeader).some(
      (key) => !ALLOWED_JOSE_HEADER_KEYS.has(key),
    )
    || joseHeader.alg !== "HS256"
    || (
      joseHeader.typ !== undefined
      && joseHeader.typ !== "JWT"
    )
  ) {
    throwLivekitWebhookAuthError();
  }
}

export async function receiveLivekitWebhook(input: {
  rawBody: string;
  authorizationHeader: string | null;
}): Promise<WebhookEvent> {
  let config;
  try {
    config = assertLivekitConfigured();
  } catch {
    throw new LivekitWebhookConfigurationError();
  }

  try {
    JSON.parse(input.rawBody);
  } catch {
    throw new LivekitWebhookPayloadError();
  }

  validateAuthorizationToken(input.authorizationHeader);

  const { apiKey, apiSecret } = config;
  const receiver = new WebhookReceiver(apiKey, apiSecret);

  try {
    return await receiver.receive(
      input.rawBody,
      input.authorizationHeader,
    );
  } catch {
    throw new LivekitWebhookAuthError();
  }
}

export async function handleLivekitWebhookEvent(
  event: WebhookEvent,
): Promise<void> {
  const livekitRoom = event.room?.name;
  if (!livekitRoom || !LIVEKIT_CALL_ROOM_PATTERN.test(livekitRoom)) {
    return;
  }

  if (event.event === "participant_joined") {
    const userId = event.participant?.identity;
    if (!userId) return;

    if (!USER_ID_PATTERN.test(userId)) {
      try {
        await removeLivekitParticipant(livekitRoom, userId);
      } catch {
        console.warn(
          "[chat/livekit-removal] Ungültige Participant-Identity konnte nicht entfernt werden.",
        );
      }
      return;
    }

    const service = await createServiceRoleClient();
    const { data: authorized, error } = await service.rpc(
      "chat_call_webhook_participant_joined",
      {
        p_livekit_room: livekitRoom,
        p_user_id: userId,
      },
    );
    if (error) {
      throw new Error("livekit_webhook_rpc_failed");
    }
    if (authorized !== true) {
      await attemptQueuedLivekitRemoval(livekitRoom, userId);
    }
    return;
  }

  if (event.event === "participant_left") {
    const userId = event.participant?.identity;
    if (!userId || !STRICT_USER_ID_PATTERN.test(userId)) {
      return;
    }

    const service = await createServiceRoleClient();
    const { error } = await service.rpc(
      "chat_call_webhook_participant_left",
      {
        p_livekit_room: livekitRoom,
        p_user_id: userId,
      },
    );
    if (error) {
      throw new Error("livekit_webhook_rpc_failed");
    }
    return;
  }

  if (event.event !== "room_finished") return;

  const service = await createServiceRoleClient();
  const { error } = await service.rpc(
    "chat_call_webhook_room_finished",
    {
      p_livekit_room: livekitRoom,
      p_reason: ROOM_FINISHED_REASON,
    },
  );

  if (error) {
    throw new Error("livekit_webhook_rpc_failed");
  }
}
