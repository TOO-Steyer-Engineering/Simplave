import { describe, expect, it } from "vitest";
import {
  financeSteeringExternalChannelSupportsKind,
  financeSteeringExternalEmailEligibleForFrequency,
  financeSteeringExternalPushEligibleForFrequency,
} from "../finance-steering-a11a-channel-contract";
import type { FinanceSteeringNotificationKind } from "../finance-steering-notification-model";

describe("finance-steering-a11a-channel-contract", () => {
  it("in_app supports all kinds", () => {
    const kinds: FinanceSteeringNotificationKind[] = ["info", "reminder", "escalation", "action_required"];
    for (const k of kinds) {
      expect(financeSteeringExternalChannelSupportsKind("in_app", k)).toBe(true);
    }
  });

  it("push supports escalation and action_required only", () => {
    expect(financeSteeringExternalChannelSupportsKind("push", "info")).toBe(false);
    expect(financeSteeringExternalChannelSupportsKind("push", "reminder")).toBe(false);
    expect(financeSteeringExternalChannelSupportsKind("push", "escalation")).toBe(true);
    expect(financeSteeringExternalChannelSupportsKind("push", "action_required")).toBe(true);
  });

  it("push immediate eligibility matches channel contract", () => {
    expect(financeSteeringExternalPushEligibleForFrequency("reminder", "immediate")).toBe(false);
    expect(financeSteeringExternalPushEligibleForFrequency("escalation", "immediate")).toBe(true);
    expect(financeSteeringExternalPushEligibleForFrequency("escalation", "off")).toBe(false);
  });

  it("email immediate excludes info", () => {
    expect(financeSteeringExternalEmailEligibleForFrequency("info", "immediate")).toBe(false);
    expect(financeSteeringExternalEmailEligibleForFrequency("reminder", "immediate")).toBe(true);
    expect(financeSteeringExternalEmailEligibleForFrequency("info", "digest_daily")).toBe(true);
  });

  it("off frequency never eligible", () => {
    expect(financeSteeringExternalEmailEligibleForFrequency("reminder", "off")).toBe(false);
  });
});
