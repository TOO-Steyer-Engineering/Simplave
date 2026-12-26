import { describe, expect, it } from "vitest";
import {
  financeSteeringIsDismissed,
  financeSteeringIsInCooldown,
} from "../finance-steering-notification-suppression";

describe("finance-steering-notification-suppression (A10)", () => {
  it("detects cooldown window", () => {
    const now = Date.parse("2026-04-10T12:00:00.000Z");
    const last = "2026-04-10T10:00:00.000Z";
    expect(financeSteeringIsInCooldown(last, 4, now)).toBe(true);
    expect(financeSteeringIsInCooldown(last, 1, now)).toBe(false);
  });

  it("detects active dismiss window", () => {
    const now = Date.parse("2026-04-10T12:00:00.000Z");
    expect(financeSteeringIsDismissed("2026-04-11T12:00:00.000Z", now)).toBe(true);
    expect(financeSteeringIsDismissed("2026-04-09T12:00:00.000Z", now)).toBe(false);
    expect(financeSteeringIsDismissed(null, now)).toBe(false);
  });
});
