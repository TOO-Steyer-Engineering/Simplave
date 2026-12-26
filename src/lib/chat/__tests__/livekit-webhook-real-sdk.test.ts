import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AccessToken } from "livekit-server-sdk";

import { POST } from "@/app/api/livekit/webhook/route";

const API_KEY = "real-sdk-test-key";
const API_SECRET = "real-sdk-test-secret-at-least-32-characters";
const LIVEKIT_ENV_KEYS = [
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET",
  "LIVEKIT_WS_URL",
  "LIVEKIT_HEALTH_URL",
] as const;

const previousEnv = new Map<string, string | undefined>();

async function signWebhookBody(rawBody: string): Promise<string> {
  const token = new AccessToken(API_KEY, API_SECRET, { ttl: "5m" });
  const grants = Reflect.get(token, "grants") as Record<string, unknown>;
  grants.sha256 = createHash("sha256")
    .update(rawBody, "utf8")
    .digest("base64");
  return token.toJwt();
}

describe("POST /api/livekit/webhook with the real LiveKit SDK", () => {
  beforeEach(() => {
    for (const key of LIVEKIT_ENV_KEYS) {
      previousEnv.set(key, process.env[key]);
    }
    process.env.LIVEKIT_API_KEY = API_KEY;
    process.env.LIVEKIT_API_SECRET = API_SECRET;
    process.env.LIVEKIT_WS_URL = "wss://rtc.simplave.example.com";
    process.env.LIVEKIT_HEALTH_URL = "http://127.0.0.1:7880/";
  });

  afterEach(() => {
    for (const key of LIVEKIT_ENV_KEYS) {
      const previous = previousEnv.get(key);
      if (previous === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous;
      }
    }
    previousEnv.clear();
  });

  it("accepts an unchanged raw body signed by a real AccessToken", async () => {
    const rawBody = '{\n  "event": "room_started"\n}\n';
    const authorization = await signWebhookBody(rawBody);

    const response = await POST(
      new Request("http://localhost/api/livekit/webhook", {
        method: "POST",
        headers: { authorization },
        body: rawBody,
      }),
    );

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  it("rejects a tampered raw body with 401", async () => {
    const signedBody = '{"event":"room_started"}';
    const authorization = await signWebhookBody(signedBody);
    const tamperedBody = '{"event":"room_started","id":"tampered"}';

    const response = await POST(
      new Request("http://localhost/api/livekit/webhook", {
        method: "POST",
        headers: { authorization },
        body: tamperedBody,
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
  });
});
