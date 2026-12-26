import "server-only";

import { NextResponse } from "next/server";

import { chatCallHeartbeat, chatCallLeave } from "@/lib/chat/chat.server";
import { createClient } from "@/lib/database/server";

const MAX_CALL_MUTATION_BODY_BYTES = 512;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type CallMutation = (
  callId: string,
) => Promise<{ ok: true; data: string } | { ok: false; error: string }>;

class PayloadTooLargeError extends Error {}
class InvalidPayloadEncodingError extends Error {}

function isJsonUtf8ContentType(contentType: string | null): boolean {
  if (!contentType) return false;
  const [mediaType, ...parameters] = contentType
    .split(";")
    .map((part) => part.trim().toLowerCase());
  if (mediaType !== "application/json") return false;
  return parameters.every(
    (parameter) => parameter === "charset=utf-8" || parameter === 'charset="utf-8"',
  );
}

async function cancelBody(body: ReadableStream<Uint8Array> | null): Promise<void> {
  if (!body || body.locked) return;
  try {
    await body.cancel();
  } catch {
    // The size boundary remains authoritative if cancellation fails.
  }
}

async function readLimitedUtf8Body(request: Request): Promise<string> {
  const declaredLength = request.headers.get("content-length");
  if (
    declaredLength
    && /^\d+$/.test(declaredLength)
    && Number(declaredLength) > MAX_CALL_MUTATION_BODY_BYTES
  ) {
    await cancelBody(request.body);
    throw new PayloadTooLargeError();
  }

  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_CALL_MUTATION_BODY_BYTES) {
        try {
          await reader.cancel();
        } catch {
          // The hard byte limit remains authoritative.
        }
        throw new PayloadTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return new TextDecoder("utf-8", {
      fatal: true,
      ignoreBOM: true,
    }).decode(bytes);
  } catch {
    throw new InvalidPayloadEncodingError();
  }
}

async function readCallId(request: Request): Promise<string | null> {
  if (!isJsonUtf8ContentType(request.headers.get("content-type"))) return null;
  const rawBody = await readLimitedUtf8Body(request);
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return null;
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return null;
  }
  const record = body as Record<string, unknown>;
  if (
    Object.keys(record).length !== 1
    || typeof record.callId !== "string"
    || !UUID_PATTERN.test(record.callId)
  ) {
    return null;
  }
  return record.callId;
}

async function handleCallMutation(
  request: Request,
  mutate: CallMutation,
): Promise<NextResponse> {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "auth" }, { status: 401 });
  }

  let callId: string | null;
  try {
    callId = await readCallId(request);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return NextResponse.json(
        { ok: false, error: "body_too_large" },
        { status: 413 },
      );
    }
    if (error instanceof InvalidPayloadEncodingError) {
      return NextResponse.json(
        { ok: false, error: "invalid_utf8" },
        { status: 400 },
      );
    }
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!callId) {
    return NextResponse.json({ ok: false, error: "callId" }, { status: 400 });
  }

  const result = await mutate(callId);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 422 },
    );
  }
  return NextResponse.json({ ok: true, id: result.data });
}

export function handleLeaveChatCallRequest(request: Request): Promise<NextResponse> {
  return handleCallMutation(request, chatCallLeave);
}

export function handleHeartbeatChatCallRequest(
  request: Request,
): Promise<NextResponse> {
  return handleCallMutation(request, chatCallHeartbeat);
}
