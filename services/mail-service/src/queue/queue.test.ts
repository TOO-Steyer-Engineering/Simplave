import { describe, expect, it } from "vitest";

import { retryDelayMs } from "./queue.js";

describe("queue retry backoff", () => {
  it("uses staged delays with jitter (30s, 2m, 10m, 1h, 6h)", () => {
    const bases = [30_000, 120_000, 600_000, 3_600_000, 21_600_000];
    for (const [index, base] of bases.entries()) {
      const attempt = index + 1;
      for (let i = 0; i < 20; i += 1) {
        const delay = retryDelayMs(attempt);
        expect(delay).toBeGreaterThanOrEqual(base);
        expect(delay).toBeLessThanOrEqual(base * 1.2);
      }
    }
  });

  it("caps at the last stage for attempts beyond the table", () => {
    const delay = retryDelayMs(99);
    expect(delay).toBeGreaterThanOrEqual(21_600_000);
    expect(delay).toBeLessThanOrEqual(21_600_000 * 1.2);
  });
});

describe("isPermanentSendFailure", () => {
  it("wiederholt keinen Versand, den das Postfach endgültig ablehnt", async () => {
    const { isPermanentSendFailure } = await import("./queue.js");
    const { ProviderError } = await import("../providers/provider.js");
    const send = { job_type: "message.send" };
    expect(isPermanentSendFailure(send, new ProviderError("400", "send_rejected", false))).toBe(true);
    expect(isPermanentSendFailure(send, new ProviderError("throttled", "throttled", true))).toBe(false);
    expect(isPermanentSendFailure(send, new Error("netz"))).toBe(false);
    expect(isPermanentSendFailure({ job_type: "folder.sync" }, new ProviderError("x", "auth_failed", false))).toBe(false);
  });
});
