import { afterEach, beforeEach, describe, expect, it } from "vitest";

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

import {
  assertLivekitConfigured,
  isLivekitEnvComplete,
  readLivekitRuntimeConfig,
} from "@/lib/chat/livekit-config.server";

describe("readLivekitRuntimeConfig", () => {
  beforeEach(() => {
    clearLivekitEnv();
  });

  afterEach(() => {
    clearLivekitEnv();
  });

  it("returns null for an empty environment", () => {
    expect(readLivekitRuntimeConfig()).toBeNull();
    expect(isLivekitEnvComplete()).toBe(false);
  });

  it("returns null for a partial environment", () => {
    process.env.LIVEKIT_API_KEY = "lk-key";
    process.env.LIVEKIT_API_SECRET = "lk-secret";

    expect(readLivekitRuntimeConfig()).toBeNull();
    expect(isLivekitEnvComplete()).toBe(false);
  });

  it("rejects http:// client URLs for wsUrl", () => {
    process.env.LIVEKIT_API_KEY = "lk-key";
    process.env.LIVEKIT_API_SECRET = "lk-secret";
    process.env.LIVEKIT_WS_URL = "http://rtc.simplave.example.com";
    process.env.LIVEKIT_HEALTH_URL = "http://127.0.0.1:7880";

    expect(readLivekitRuntimeConfig()).toBeNull();
    expect(isLivekitEnvComplete()).toBe(false);
  });

  it.each([
    "wss://user:pass@rtc.simplave.example.com",
    "wss://rtc.simplave.example.com/rtc",
    "wss://rtc.simplave.example.com?query=1",
    "wss://rtc.simplave.example.com#fragment",
    "wss://rtc.simplave.example.com:7443",
    "wss://RTC.simplave.example.com",
  ])("rejects non-canonical LIVEKIT_WS_URL %s", (value) => {
    setValidLivekitEnv();
    process.env.LIVEKIT_WS_URL = value;

    expect(readLivekitRuntimeConfig()).toBeNull();
  });

  it("accepts the explicit standard WSS port 443", () => {
    setValidLivekitEnv();
    process.env.LIVEKIT_WS_URL = "wss://rtc.simplave.example.com:443";

    expect(readLivekitRuntimeConfig()?.wsUrl).toBe(
      "wss://rtc.simplave.example.com:443",
    );
  });

  it.each([
    "http://127.0.0.1:7880",
    "http://localhost:7880/",
    "http://127.0.0.1:7880/health",
    "http://127.0.0.1:7880/?query=1",
    "https://127.0.0.1:7880/",
    "http://user:pass@127.0.0.1:7880/",
    "http://example.com:7880/",
  ])("rejects non-canonical LIVEKIT_HEALTH_URL %s", (value) => {
    setValidLivekitEnv();
    process.env.LIVEKIT_HEALTH_URL = value;

    expect(readLivekitRuntimeConfig()).toBeNull();
  });

  it("returns validated config when all env vars are set", () => {
    setValidLivekitEnv();

    expect(readLivekitRuntimeConfig()).toEqual({
      apiKey: "lk-key",
      apiSecret: "lk-secret",
      wsUrl: "wss://rtc.simplave.example.com",
      healthUrl: "http://127.0.0.1:7880/",
    });
    expect(isLivekitEnvComplete()).toBe(true);
  });
});

describe("assertLivekitConfigured", () => {
  beforeEach(() => {
    clearLivekitEnv();
  });

  afterEach(() => {
    clearLivekitEnv();
  });

  it("throws livekit_unconfigured without leaking secrets", () => {
    process.env.LIVEKIT_API_KEY = "super-secret-key";

    expect(() => assertLivekitConfigured()).toThrow("livekit_unconfigured");

    try {
      assertLivekitConfigured();
    } catch (error) {
      expect(String(error)).not.toContain("super-secret-key");
    }
  });

  it("returns config when environment is complete", () => {
    setValidLivekitEnv();

    expect(assertLivekitConfigured()).toEqual({
      apiKey: "lk-key",
      apiSecret: "lk-secret",
      wsUrl: "wss://rtc.simplave.example.com",
      healthUrl: "http://127.0.0.1:7880/",
    });
  });
});
