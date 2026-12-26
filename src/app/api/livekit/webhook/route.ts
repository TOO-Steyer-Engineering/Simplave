import {
  handleLivekitWebhookEvent,
  LivekitWebhookAuthError,
  LivekitWebhookConfigurationError,
  LivekitWebhookPayloadError,
  receiveLivekitWebhook,
} from "@/lib/chat/livekit-webhook.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;

class WebhookPayloadTooLargeError extends Error {}

async function cancelBody(
  body: ReadableStream<Uint8Array> | null,
): Promise<void> {
  if (!body || body.locked) {
    return;
  }
  try {
    await body.cancel();
  } catch {
    // The response boundary remains detail-free even if cancellation fails.
  }
}

async function readRawWebhookBody(request: Request): Promise<string> {
  const contentLengthHeader = request.headers.get("content-length");
  if (
    contentLengthHeader
    && /^\d+$/.test(contentLengthHeader)
    && Number(contentLengthHeader) > MAX_WEBHOOK_BODY_BYTES
  ) {
    await cancelBody(request.body);
    throw new WebhookPayloadTooLargeError();
  }

  if (!request.body) {
    return "";
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      totalBytes += value.byteLength;
      if (totalBytes > MAX_WEBHOOK_BODY_BYTES) {
        try {
          await reader.cancel();
        } catch {
          // The size boundary remains authoritative if cancellation fails.
        }
        throw new WebhookPayloadTooLargeError();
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
    throw new LivekitWebhookPayloadError();
  }
}

export async function POST(request: Request): Promise<Response> {
  const authorizationHeader = request.headers.get("authorization");
  if (!authorizationHeader) {
    return new Response(null, { status: 401 });
  }

  let rawBody: string;
  try {
    rawBody = await readRawWebhookBody(request);
  } catch (error) {
    if (error instanceof WebhookPayloadTooLargeError) {
      return new Response(null, { status: 413 });
    }
    if (error instanceof LivekitWebhookPayloadError) {
      return new Response(null, { status: 400 });
    }
    return new Response(null, { status: 500 });
  }

  let event;
  try {
    event = await receiveLivekitWebhook({
      rawBody,
      authorizationHeader,
    });
  } catch (error) {
    if (error instanceof LivekitWebhookAuthError) {
      return new Response(null, { status: 401 });
    }
    if (error instanceof LivekitWebhookConfigurationError) {
      return new Response(null, { status: 500 });
    }
    if (error instanceof LivekitWebhookPayloadError) {
      return new Response(null, { status: 400 });
    }
    return new Response(null, { status: 500 });
  }

  try {
    await handleLivekitWebhookEvent(event);
  } catch {
    return new Response(null, { status: 500 });
  }

  return new Response(null, { status: 204 });
}
