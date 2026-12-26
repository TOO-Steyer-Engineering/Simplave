import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/database/runtime.server", () => ({
  getRuntimeMailServiceConfig: vi.fn(),
}));

import { getRuntimeMailServiceConfig } from "@/lib/database/runtime.server";
import { mailServiceBearerOk } from "../mail-service-token";

describe("mailServiceBearerOk", () => {
  beforeEach(() => {
    vi.mocked(getRuntimeMailServiceConfig).mockResolvedValue({ serviceToken: "secret" });
  });

  it("akzeptiert den gleichen Token", async () => {
    expect(await mailServiceBearerOk("Bearer secret")).toBe(true);
  });

  it("lehnt anderen Token ab", async () => {
    expect(await mailServiceBearerOk("Bearer wrong")).toBe(false);
  });

  it("lehnt null header ab", async () => {
    expect(await mailServiceBearerOk(null)).toBe(false);
  });
});
