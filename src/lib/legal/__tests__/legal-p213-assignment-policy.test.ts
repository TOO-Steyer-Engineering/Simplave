import { describe, expect, it } from "vitest";
import { isAssignmentTransitionAllowed } from "../assignment-ownership-policy";

describe("P2.13 assignment policy", () => {
  it("allows initial assign", () => {
    expect(
      isAssignmentTransitionAllowed({
        action: "assign",
        actorUserId: "u-admin",
        currentAssigneeUserId: null,
        nextAssigneeUserId: "u-1",
        hasLegalAdminPermission: true,
      })
    ).toBe(true);
  });

  it("blocks invalid unassign without current owner", () => {
    expect(
      isAssignmentTransitionAllowed({
        action: "unassign",
        actorUserId: "u-admin",
        currentAssigneeUserId: null,
        nextAssigneeUserId: null,
        hasLegalAdminPermission: true,
      })
    ).toBe(false);
  });

  it("allows self-assign only to own user id", () => {
    expect(
      isAssignmentTransitionAllowed({
        action: "self_assign",
        actorUserId: "u-admin",
        currentAssigneeUserId: null,
        nextAssigneeUserId: "u-admin",
        hasLegalAdminPermission: true,
      })
    ).toBe(true);
    expect(
      isAssignmentTransitionAllowed({
        action: "self_assign",
        actorUserId: "u-admin",
        currentAssigneeUserId: null,
        nextAssigneeUserId: "u-other",
        hasLegalAdminPermission: true,
      })
    ).toBe(false);
  });
});

