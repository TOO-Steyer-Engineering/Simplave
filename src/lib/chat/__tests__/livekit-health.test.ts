import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type {
  ClientRequest,
  IncomingMessage,
  RequestOptions,
} from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const LIVEKIT_ENV_KEYS = [
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET",
  "LIVEKIT_WS_URL",
  "LIVEKIT_HEALTH_URL",
] as const;

function clearLivekitEnv(): void {
  for (const key of LIVEKIT_ENV_KEYS) {
    delete process.env[key];
  }
}

function setValidLivekitEnv(): void {
  process.env.LIVEKIT_API_KEY = "lk-key";
  process.env.LIVEKIT_API_SECRET = "lk-secret";
  process.env.LIVEKIT_WS_URL = "wss://rtc.simplave.example.com";
  process.env.LIVEKIT_HEALTH_URL = "http://127.0.0.1:7880/";
}

function createHttpRequestFactory(responseInput: {
  status: number;
  body: string | Buffer;
}) {
  let responseCallback:
    | ((response: IncomingMessage) => void)
    | undefined;
  let timeoutCallback: (() => void) | undefined;
  const response = Object.assign(new EventEmitter(), {
    statusCode: responseInput.status,
    destroy: vi.fn(),
  }) as unknown as IncomingMessage;
  const request = Object.assign(new EventEmitter(), {
    setTimeout: vi.fn((_ms: number, callback: () => void) => {
      timeoutCallback = callback;
      return request;
    }),
    end: vi.fn(() => {
      responseCallback?.(response);
      queueMicrotask(() => {
        response.emit("data", responseInput.body);
        response.emit("end");
      });
    }),
    destroy: vi.fn((error?: Error) => {
      if (error) request.emit("error", error);
    }),
  }) as unknown as ClientRequest;
  const factory = vi.fn(
    (
      _options: RequestOptions,
      callback: (incoming: IncomingMessage) => void,
    ) => {
      responseCallback = callback;
      return request;
    },
  );

  return {
    factory,
    request,
    response,
    triggerTimeout: () => timeoutCallback?.(),
  };
}

describe("nodeHttpLivekitHealthTransport", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("nutzt node:http mit RFC6455-Key, festem Pfad, Timeout und Bodylimit", async () => {
    const fetchSpy = vi.fn(() => {
      throw new Error("fetch must not be used");
    });
    vi.stubGlobal("fetch", fetchSpy);
    const fake = createHttpRequestFactory({
      status: 401,
      body: "invalid authorization token",
    });
    const {
      LIVEKIT_HEALTH_MAX_BODY_BYTES,
      LIVEKIT_HEALTH_TIMEOUT_MS,
      nodeHttpLivekitHealthTransport,
    } = await import("@/lib/chat/livekit-health.server");

    await expect(
      nodeHttpLivekitHealthTransport(
        {
          hostname: "127.0.0.1",
          port: 7880,
          path: "/rtc?access_token=invalid",
          timeoutMs: LIVEKIT_HEALTH_TIMEOUT_MS,
          maxBodyBytes: LIVEKIT_HEALTH_MAX_BODY_BYTES,
        },
        fake.factory,
      ),
    ).resolves.toEqual({
      status: 401,
      body: "invalid authorization token",
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(fake.factory).toHaveBeenCalledWith(
      expect.objectContaining({
        hostname: "127.0.0.1",
        port: 7880,
        method: "GET",
        path: "/rtc?access_token=invalid",
        headers: {
          Connection: "Upgrade",
          Upgrade: "websocket",
          "Sec-WebSocket-Key": "MDEyMzQ1Njc4OWFiY2RlZg==",
          "Sec-WebSocket-Version": "13",
        },
      }),
      expect.any(Function),
    );
    expect(fake.request.setTimeout).toHaveBeenCalledWith(
      LIVEKIT_HEALTH_TIMEOUT_MS,
      expect.any(Function),
    );
    expect(LIVEKIT_HEALTH_MAX_BODY_BYTES).toBe(4096);
    expect(
      Buffer.from("MDEyMzQ1Njc4OWFiY2RlZg==", "base64"),
    ).toEqual(Buffer.from("0123456789abcdef", "ascii"));
  });

  it("bricht übergroße Response-Bodies begrenzt ab", async () => {
    const fake = createHttpRequestFactory({
      status: 401,
      body: Buffer.alloc(4097, 0x61),
    });
    const { nodeHttpLivekitHealthTransport } = await import(
      "@/lib/chat/livekit-health.server"
    );

    await expect(
      nodeHttpLivekitHealthTransport(
        {
          hostname: "127.0.0.1",
          port: 7880,
          path: "/rtc?access_token=invalid",
          timeoutMs: 2500,
          maxBodyBytes: 4096,
        },
        fake.factory,
      ),
    ).rejects.toThrow("livekit_health_body_too_large");
    expect(fake.response.destroy).toHaveBeenCalled();
  });

  it("bricht die Anfrage beim Timeout ab", async () => {
    const fake = createHttpRequestFactory({
      status: 401,
      body: "invalid token",
    });
    const { nodeHttpLivekitHealthTransport } = await import(
      "@/lib/chat/livekit-health.server"
    );
    const pending = nodeHttpLivekitHealthTransport(
      {
        hostname: "127.0.0.1",
        port: 7880,
        path: "/rtc?access_token=invalid",
        timeoutMs: 2500,
        maxBodyBytes: 4096,
      },
      fake.factory,
    );

    fake.triggerTimeout();

    await expect(pending).rejects.toThrow("livekit_health_timeout");
  });

  it("enthält keinen fetch- oder undici-Upgrade-Pfad", () => {
    const source = readFileSync(
      join(process.cwd(), "src/lib/chat/livekit-health.server.ts"),
      "utf8",
    );

    expect(source).toContain('from "node:http"');
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toMatch(/undici/i);
  });
});

describe("probeLivekitHealth", () => {
  beforeEach(() => {
    clearLivekitEnv();
  });

  afterEach(() => {
    clearLivekitEnv();
    vi.restoreAllMocks();
  });

  it("returns unconfigured when env is incomplete", async () => {
    const transport = vi.fn();
    const { probeLivekitHealth } = await import("@/lib/chat/livekit-health.server");

    await expect(probeLivekitHealth(transport)).resolves.toEqual({
      configured: false,
      signalingReachable: false,
    });
    expect(transport).not.toHaveBeenCalled();
  });

  it("accepts only LiveKit's invalid-token 401 challenge", async () => {
    setValidLivekitEnv();
    const transport = vi.fn().mockResolvedValue({
      status: 401,
      body: "invalid authorization token",
    });
    const { probeLivekitHealth } = await import("@/lib/chat/livekit-health.server");

    await expect(probeLivekitHealth(transport)).resolves.toEqual({
      configured: true,
      signalingReachable: true,
    });
    expect(transport).toHaveBeenCalledWith({
      hostname: "127.0.0.1",
      port: 7880,
      path: "/rtc?access_token=invalid",
      timeoutMs: 2500,
      maxBodyBytes: 4096,
    });
  });

  it.each([200, 204, 404, 426, 503])(
    "rejects generic HTTP %s responses",
    async (status) => {
      setValidLivekitEnv();
      const transport = vi.fn().mockResolvedValue({
        status,
        body: "unexpected response",
      });
      const { probeLivekitHealth } = await import(
        "@/lib/chat/livekit-health.server"
      );

      await expect(probeLivekitHealth(transport)).resolves.toEqual({
        configured: true,
        signalingReachable: false,
      });
    },
  );

  it("rejects a generic 401 and contains transport failures", async () => {
    setValidLivekitEnv();
    const { probeLivekitHealth } = await import("@/lib/chat/livekit-health.server");

    await expect(
      probeLivekitHealth(
        vi.fn().mockResolvedValue({
          status: 401,
          body: "generic unauthorized",
        }),
      ),
    ).resolves.toEqual({
      configured: true,
      signalingReachable: false,
    });
    await expect(
      probeLivekitHealth(
        vi.fn().mockRejectedValue(new Error("secret transport detail")),
      ),
    ).resolves.toEqual({
      configured: true,
      signalingReachable: false,
    });
  });
});
