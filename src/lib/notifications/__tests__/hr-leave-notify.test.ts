import { describe, expect, it } from "vitest";
import {
  leaveDecisionCopy,
  leaveSubmittedCopy,
  resolveLeaveSubmitRecipientUserIds,
} from "@/lib/notifications/hr-leave-notify";

describe("resolveLeaveSubmitRecipientUserIds", () => {
  it("nimmt den direkten Manager, sonst hr.manage", () => {
    expect(
      resolveLeaveSubmitRecipientUserIds({
        managerUserId: "mgr",
        hrManageUserIds: ["hr1", "hr2"],
      }),
    ).toEqual(["mgr"]);
    expect(
      resolveLeaveSubmitRecipientUserIds({
        managerUserId: null,
        hrManageUserIds: ["hr1", "hr1", "hr2"],
      }),
    ).toEqual(["hr1", "hr2"]);
  });
});

describe("leave copy", () => {
  it("unterscheidet Antrag und Entscheidung", () => {
    expect(leaveSubmittedCopy("leave").title).toBe("Urlaubsantrag");
    expect(leaveSubmittedCopy("flextime").title).toBe("Gleitzeitantrag");
    expect(leaveDecisionCopy({ kind: "leave", approved: true }).category).toBe("INFO");
    expect(leaveDecisionCopy({ kind: "leave", approved: false }).category).toBe("WARNING");
    expect(leaveDecisionCopy({ kind: "flextime", approved: true }).title).toBe("Gleitzeit genehmigt");
  });
});
