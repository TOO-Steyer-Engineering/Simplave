import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { authorizeCronRequest } from "../cron-auth";

function req(auth?: string): NextRequest {
  return new NextRequest("http://local/api/cron", {
    method: "POST",
    headers: auth ? { authorization: auth } : undefined,
  });
}

describe("authorizeCronRequest", () => {
  const prevSecret = process.env.CRON_SECRET;

  afterEach(() => {
    if (prevSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevSecret;
    // NODE_ENV ist in den Node-Typen schreibgeschützt, deshalb über Vitest.
    vi.unstubAllEnvs();
  });

  it("blockt Production ohne Secret", () => {
    delete process.env.CRON_SECRET;
    vi.stubEnv("NODE_ENV", "production");
    const res = authorizeCronRequest(req());
    expect(res?.status).toBe(503);
  });

  it("lässt Development ohne Secret durch", () => {
    delete process.env.CRON_SECRET;
    vi.stubEnv("NODE_ENV", "development");
    expect(authorizeCronRequest(req())).toBeNull();
  });

  it("prüft Bearer timing-safe", () => {
    process.env.CRON_SECRET = "s3cret";
    vi.stubEnv("NODE_ENV", "production");
    expect(authorizeCronRequest(req())?.status).toBe(401);
    expect(authorizeCronRequest(req("Bearer wrong"))?.status).toBe(401);
    expect(authorizeCronRequest(req("Bearer s3cret"))).toBeNull();
  });
});
