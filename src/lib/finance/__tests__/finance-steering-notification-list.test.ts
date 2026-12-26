import { describe, expect, it } from "vitest";
import {
  parseFinanceSteeringNotificationPayload,
  resolveFinanceSteeringLiveToastBody,
} from "../finance-steering-notification-list";

describe("finance-steering-notification-list (A10)", () => {
  it("parses valid v1 payload", () => {
    const p = parseFinanceSteeringNotificationPayload({
      v: 1,
      ruleId: "a9_overdue_open_items",
      contextKey: "overview:x",
      context: "overview",
      kind: "reminder",
      titleKey: "a",
      bodyKey: "b",
    });
    expect(p?.ruleId).toBe("a9_overdue_open_items");
    expect(p?.kind).toBe("reminder");
  });

  it("toast uses the catalog sentence and drops the stored audit line", () => {
    const stored =
      "2 überfällige offene Position(en) im gleichen Forderungsfilter wie diese Ansicht.\n\nNachvollziehbarkeit: a9_overdue_open_items · Eskalation (finance.manage) · Routing: Sie.";
    const text = resolveFinanceSteeringLiveToastBody(
      (key, vars) => (key.endsWith(".body") ? `${vars?.count} überfällige offene Positionen im gleichen Filter wie diese Ansicht.` : key),
      {
        source_type: "FINANCE_STEERING_A10",
        body: stored,
        payload: {
          v: 1,
          ruleId: "a9_overdue_open_items",
          contextKey: "overview:x",
          context: "overview",
          kind: "escalation",
          titleKey: "finance.steeringA9.signal.overdue.title",
          bodyKey: "finance.steeringA9.signal.overdue.body",
          bodyParams: { count: "2" },
        },
      }
    );
    expect(text).toBe("2 überfällige offene Positionen im gleichen Filter wie diese Ansicht.");
    expect(text).not.toContain("a9_overdue_open_items");
  });

  it("rejects invalid payloads", () => {
    expect(parseFinanceSteeringNotificationPayload(null)).toBeNull();
    expect(parseFinanceSteeringNotificationPayload({ v: 2 })).toBeNull();
    expect(parseFinanceSteeringNotificationPayload({ v: 1, ruleId: "x" })).toBeNull();
  });
});
