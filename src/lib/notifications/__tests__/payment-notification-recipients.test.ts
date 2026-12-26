import { describe, expect, it } from "vitest";
import { mergePaymentNotificationRecipients } from "@/lib/notifications/payment-notification-recipients";

describe("mergePaymentNotificationRecipients", () => {
  it("nimmt Actor plus write und manage, ohne Duplikate", () => {
    expect(
      mergePaymentNotificationRecipients("actor", ["w1", "actor"], ["m1", "w1"]),
    ).toEqual(["actor", "w1", "m1"]);
  });

  it("behält den Actor auch ohne Finance-Rollen", () => {
    expect(mergePaymentNotificationRecipients("actor", [], [])).toEqual(["actor"]);
  });
});
