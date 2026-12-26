import { describe, expect, it } from "vitest";
import { financeSteeringShouldSkipInAppDelivery } from "../finance-steering-a11c-delivery-guards";
import { financeSteeringPayloadMatchesSignalContext } from "../finance-steering-a11c-cross-scope";
import type { FinanceSteeringProactiveSignal } from "../finance-steering-alert-rules";
import type { FinanceSteeringNotificationPayloadV1 } from "../finance-steering-notification-model";
import { financeSteeringNotificationContextKey } from "../finance-steering-notification-model";

describe("finance-steering-a11c-delivery-guards", () => {
  it("skips when suppression dismiss is active", () => {
    expect(
      financeSteeringShouldSkipInAppDelivery({
        suppressionDismissActive: true,
        suppressionCooldownActive: false,
        workflowStatus: null,
      })
    ).toBe(true);
  });

  it("skips when suppression cooldown is active", () => {
    expect(
      financeSteeringShouldSkipInAppDelivery({
        suppressionDismissActive: false,
        suppressionCooldownActive: true,
        workflowStatus: null,
      })
    ).toBe(true);
  });

  it("skips when workflow is dismissed", () => {
    expect(
      financeSteeringShouldSkipInAppDelivery({
        suppressionDismissActive: false,
        suppressionCooldownActive: false,
        workflowStatus: "dismissed",
      })
    ).toBe(true);
  });

  it("does not skip for acknowledged workflow alone", () => {
    expect(
      financeSteeringShouldSkipInAppDelivery({
        suppressionDismissActive: false,
        suppressionCooldownActive: false,
        workflowStatus: "acknowledged",
      })
    ).toBe(false);
  });

  it("does not skip when no workflow row and no suppression block", () => {
    expect(
      financeSteeringShouldSkipInAppDelivery({
        suppressionDismissActive: false,
        suppressionCooldownActive: false,
        workflowStatus: null,
      })
    ).toBe(false);
  });
});

describe("finance-steering-a11c-cross-scope payload vs signal", () => {
  const signal: FinanceSteeringProactiveSignal = {
    ruleId: "a9_test_rule",
    severity: "attention",
    titleKey: "finance.steeringA9.signal.x",
    bodyKey: "finance.steeringA9.signal.xBody",
    bodyParams: { n: "3" },
    trustLineKeys: [],
    actionHref: "/dashboard/finance/steering",
  };

  it("matches payload built with canonical contextKey", () => {
    const contextKey = financeSteeringNotificationContextKey("steering", signal);
    const payload: FinanceSteeringNotificationPayloadV1 = {
      v: 1,
      ruleId: signal.ruleId,
      contextKey,
      context: "steering",
      kind: "reminder",
      titleKey: signal.titleKey,
      bodyKey: signal.bodyKey,
      bodyParams: signal.bodyParams,
    };
    expect(financeSteeringPayloadMatchesSignalContext(payload, "steering", signal)).toBe(true);
  });

  it("rejects drifted contextKey", () => {
    const payload: FinanceSteeringNotificationPayloadV1 = {
      v: 1,
      ruleId: signal.ruleId,
      contextKey: "wrong:key",
      context: "steering",
      kind: "reminder",
      titleKey: signal.titleKey,
      bodyKey: signal.bodyKey,
    };
    expect(financeSteeringPayloadMatchesSignalContext(payload, "steering", signal)).toBe(false);
  });

  it("rejects context mismatch", () => {
    const contextKey = financeSteeringNotificationContextKey("steering", signal);
    const payload: FinanceSteeringNotificationPayloadV1 = {
      v: 1,
      ruleId: signal.ruleId,
      contextKey,
      context: "overview",
      kind: "reminder",
      titleKey: signal.titleKey,
      bodyKey: signal.bodyKey,
    };
    expect(financeSteeringPayloadMatchesSignalContext(payload, "steering", signal)).toBe(false);
  });
});
