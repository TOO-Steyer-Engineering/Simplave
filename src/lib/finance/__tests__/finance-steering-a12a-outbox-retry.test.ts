import { describe, expect, it } from "vitest";
import {
  FINANCE_STEERING_OUTBOX_MAX_ATTEMPTS,
  financeSteeringOutboxIsTerminalProviderError,
  financeSteeringOutboxNextRetryIsoUtc,
} from "../finance-steering-a12a-outbox-retry";

describe("financeSteeringOutboxIsTerminalProviderError", () => {
  it("treats rate_limit as retryable", () => {
    expect(financeSteeringOutboxIsTerminalProviderError("rate_limit")).toBe(false);
  });

  it("treats server_error as retryable", () => {
    expect(financeSteeringOutboxIsTerminalProviderError("server_error")).toBe(false);
  });

  it("treats missing_profile_email as terminal", () => {
    expect(financeSteeringOutboxIsTerminalProviderError("missing_profile_email")).toBe(true);
  });

  it("treats invalid_email as terminal", () => {
    expect(financeSteeringOutboxIsTerminalProviderError("invalid_email")).toBe(true);
  });
});

describe("financeSteeringOutboxNextRetryIsoUtc", () => {
  it("schedules a future retry", () => {
    const now = Date.UTC(2026, 0, 1, 12, 0, 0);
    const iso = financeSteeringOutboxNextRetryIsoUtc({ attemptCountAfterIncrement: 1, nowMs: now });
    expect(Date.parse(iso)).toBeGreaterThan(now);
  });
});

describe("FINANCE_STEERING_OUTBOX_MAX_ATTEMPTS", () => {
  it("matches SQL claim window", () => {
    expect(FINANCE_STEERING_OUTBOX_MAX_ATTEMPTS).toBe(8);
  });
});
