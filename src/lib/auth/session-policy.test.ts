import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_INSTALLATION_SESSION_BOUNDS,
  clampInt,
  decodeSessionPolicyRequestHeader,
  encodeSessionPolicyRequestHeader,
  evaluateSessionExpiry,
  raceTimeout,
  resolveEffectiveSessionPolicy,
  secondsUntilSessionEnd,
  splitInactivityDuration,
} from "./session-policy";

describe("session-policy", () => {
  it("clamps tenant values to installation bounds", () => {
    const policy = resolveEffectiveSessionPolicy(
      DEFAULT_INSTALLATION_SESSION_BOUNDS,
      5,
      2000,
    );
    expect(policy.inactivityMinutes).toBe(15);
    expect(policy.timeboxHours).toBe(720);
  });

  it("uses installation defaults when tenant values are null", () => {
    const policy = resolveEffectiveSessionPolicy(
      DEFAULT_INSTALLATION_SESSION_BOUNDS,
      null,
      null,
    );
    // 72 h ab letzter Nutzung, spätestens nach 30 Tagen.
    expect(policy.inactivityMinutes).toBe(4320);
    expect(policy.timeboxHours).toBe(720);
  });

  it("expires on inactivity", () => {
    const now = new Date("2026-06-26T12:00:00Z");
    const lastActivity = new Date("2026-06-26T11:00:00Z");
    const sessionStarted = new Date("2026-06-26T08:00:00Z");

    const result = evaluateSessionExpiry(
      lastActivity,
      sessionStarted,
      45,
      10,
      now,
    );

    expect(result.expired).toBe(true);
    expect(result.reason).toBe("inactivity");
  });

  it("expires on timebox even with recent activity", () => {
    const now = new Date("2026-06-26T19:00:00Z");
    const lastActivity = new Date("2026-06-26T18:55:00Z");
    const sessionStarted = new Date("2026-06-26T08:00:00Z");

    const result = evaluateSessionExpiry(
      lastActivity,
      sessionStarted,
      45,
      10,
      now,
    );

    expect(result.expired).toBe(true);
    expect(result.reason).toBe("timebox");
  });

  it("returns the sooner deadline as seconds until session end", () => {
    const evaluation = evaluateSessionExpiry(
      new Date("2026-06-26T11:50:00Z"),
      new Date("2026-06-26T08:00:00Z"),
      45,
      10,
      new Date("2026-06-26T12:00:00Z"),
    );

    expect(secondsUntilSessionEnd(evaluation)).toBe(
      Math.min(
        evaluation.secondsUntilInactivity,
        evaluation.secondsUntilTimebox,
      ),
    );
    expect(evaluation.expired).toBe(false);
  });

  it("clampInt respects min and max", () => {
    expect(clampInt(100, 15, 60)).toBe(60);
    expect(clampInt(5, 15, 60)).toBe(15);
    expect(clampInt(30, 15, 60)).toBe(30);
  });

  it("keeps inactivity labels in minutes below one hour", () => {
    expect(splitInactivityDuration(15)).toEqual({ kind: "minutes", minutes: 15 });
    expect(splitInactivityDuration(45)).toEqual({ kind: "minutes", minutes: 45 });
  });

  it("converts exact hours and mixed inactivity durations", () => {
    expect(splitInactivityDuration(60)).toEqual({ kind: "hours", hours: 1 });
    expect(splitInactivityDuration(75)).toEqual({
      kind: "hoursMinutes",
      hours: 1,
      minutes: 15,
    });
    expect(splitInactivityDuration(480)).toEqual({ kind: "hours", hours: 8 });
  });
});

describe("session policy request header", () => {
  it("roundtrips the layout payload", () => {
    const payload = {
      inactivityMinutes: 20,
      timeboxHours: 8,
      warningMinutes: 3,
      sessionStartedAt: "2026-09-08T10:00:00.000Z",
      lastActivityAt: "2026-09-08T11:00:00.000Z",
      expired: false,
    };
    expect(decodeSessionPolicyRequestHeader(encodeSessionPolicyRequestHeader(payload))).toEqual(
      payload,
    );
  });

  it("rejects garbage", () => {
    expect(decodeSessionPolicyRequestHeader("not-json")).toBeNull();
    expect(decodeSessionPolicyRequestHeader(null)).toBeNull();
  });
});

describe("sessionPolicyPayloadFromTouchRaw", () => {
  it("liefert kein Header-Payload bei abgelaufener Session", async () => {
    const { sessionPolicyPayloadFromTouchRaw } = await import("./session-policy");
    expect(
      sessionPolicyPayloadFromTouchRaw({
        expired: true,
        inactivity_minutes: 45,
        timebox_hours: 10,
      }),
    ).toBeNull();
  });
});

describe("raceTimeout", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns null when the promise exceeds the budget", async () => {
    vi.useFakeTimers();
    const pending = raceTimeout(new Promise((resolve) => setTimeout(() => resolve("late"), 50)), 10);
    await vi.advanceTimersByTimeAsync(10);
    await expect(pending).resolves.toBeNull();
  });

  it("returns the value when it wins the race", async () => {
    await expect(raceTimeout(Promise.resolve("ok"), 50)).resolves.toBe("ok");
  });
});
