import { describe, expect, it } from "vitest";
import { shouldNotifyLeadOwner } from "@/lib/notifications/crm-lead-assigned-notify";

describe("shouldNotifyLeadOwner", () => {
  it("nur bei Wechsel auf einen anderen User als den Actor", () => {
    expect(
      shouldNotifyLeadOwner({
        actorUserId: "actor",
        previousOwnerUserId: null,
        nextOwnerUserId: "owner",
      }),
    ).toBe(true);
    expect(
      shouldNotifyLeadOwner({
        actorUserId: "actor",
        previousOwnerUserId: "old",
        nextOwnerUserId: "actor",
      }),
    ).toBe(false);
    expect(
      shouldNotifyLeadOwner({
        actorUserId: "actor",
        previousOwnerUserId: "owner",
        nextOwnerUserId: "owner",
      }),
    ).toBe(false);
    expect(
      shouldNotifyLeadOwner({
        actorUserId: "actor",
        previousOwnerUserId: "old",
        nextOwnerUserId: null,
      }),
    ).toBe(false);
  });
});
