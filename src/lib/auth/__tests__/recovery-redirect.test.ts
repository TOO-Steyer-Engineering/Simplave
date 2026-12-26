import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  headers: {} as Record<string, string>,
  siteUrl: null as string | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(state.headers),
}));
vi.mock("@/lib/database/runtime.server", () => ({
  getRuntimeSelfHostedStackConfig: async () => (state.siteUrl ? { siteUrl: state.siteUrl } : null),
}));

import { resolveRecoveryRedirectTo } from "../recovery-redirect.server";

function clearEnv() {
  vi.stubEnv("EASYERP_PUBLIC_APP_URL", "");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
  vi.stubEnv("EASYERP_APP_URL", "");
}

describe("resolveRecoveryRedirectTo", () => {
  beforeEach(() => {
    state.headers = {};
    state.siteUrl = null;
    clearEnv();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the configured public app URL when present", async () => {
    vi.stubEnv("EASYERP_PUBLIC_APP_URL", "https://app.example.test/");
    state.headers = { host: "evil.example" };
    await expect(resolveRecoveryRedirectTo()).resolves.toBe("https://app.example.test/auth/reset-password");
    await expect(resolveRecoveryRedirectTo({ trustRequestHost: false })).resolves.toBe(
      "https://app.example.test/auth/reset-password",
    );
  });

  it("falls back to request host headers for signed-in admins", async () => {
    state.headers = { "x-forwarded-host": "easyerp.localhost:8035", "x-forwarded-proto": "http" };
    await expect(resolveRecoveryRedirectTo()).resolves.toBe("http://easyerp.localhost:8035/auth/reset-password");
  });

  it("never takes the host header for anonymous requests", async () => {
    state.headers = { host: "evil.example", "x-forwarded-proto": "https" };
    await expect(resolveRecoveryRedirectTo({ trustRequestHost: false })).rejects.toThrow(
      "recovery_origin_not_configured",
    );
    state.siteUrl = "https://erp.firma.de";
    await expect(resolveRecoveryRedirectTo({ trustRequestHost: false })).resolves.toBe(
      "https://erp.firma.de/auth/reset-password",
    );
  });

  it("accepts a stored localhost site URL only when the app is called that way", async () => {
    state.siteUrl = "http://localhost:3000";
    state.headers = { host: "localhost:3000" };
    await expect(resolveRecoveryRedirectTo({ trustRequestHost: false })).resolves.toBe(
      "http://localhost:3000/auth/reset-password",
    );
    state.headers = { host: "erp.firma.de" };
    await expect(resolveRecoveryRedirectTo({ trustRequestHost: false })).rejects.toThrow(
      "recovery_origin_not_configured",
    );
  });
});
