import { describe, expect, it } from "vitest";
import type { FinanceSteeringProactiveSignal } from "../finance-steering-alert-rules";
import {
  financeSteeringCooldownHoursForSeverity,
  financeSteeringInAppCategoryForKind,
  financeSteeringNotificationContextKey,
  financeSteeringNotificationKindForSignal,
} from "../finance-steering-notification-model";

describe("finance-steering-notification-model (A10)", () => {
  it("maps severity to kind by manager flag", () => {
    expect(financeSteeringNotificationKindForSignal("critical", true)).toBe("escalation");
    expect(financeSteeringNotificationKindForSignal("critical", false)).toBe("action_required");
    expect(financeSteeringNotificationKindForSignal("attention", false)).toBe("reminder");
    expect(financeSteeringNotificationKindForSignal("info", false)).toBe("info");
  });

  it("maps kind to in-app category", () => {
    expect(financeSteeringInAppCategoryForKind("info")).toBe("INFO");
    expect(financeSteeringInAppCategoryForKind("reminder")).toBe("WARNING");
    expect(financeSteeringInAppCategoryForKind("escalation")).toBe("WARNING");
    expect(financeSteeringInAppCategoryForKind("action_required")).toBe("ACTION");
  });

  it("builds stable context keys", () => {
    const s = {
      ruleId: "a9_overdue_open_items",
      severity: "critical",
      titleKey: "t",
      bodyKey: "b",
      bodyParams: { count: "3" },
      trustLineKeys: [],
    } satisfies FinanceSteeringProactiveSignal;
    expect(financeSteeringNotificationContextKey("overview", s)).toBe(
      'overview:a9_overdue_open_items:{"count":"3"}'
    );
  });

  it("defines cooldown hours by severity", () => {
    expect(financeSteeringCooldownHoursForSeverity("critical")).toBe(4);
    expect(financeSteeringCooldownHoursForSeverity("attention")).toBe(24);
    expect(financeSteeringCooldownHoursForSeverity("info")).toBe(168);
  });
});
