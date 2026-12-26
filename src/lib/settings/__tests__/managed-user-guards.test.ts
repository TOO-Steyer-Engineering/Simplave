import { describe, expect, it } from "vitest";
import { assertManagedUserOperation } from "../managed-user-guards";

const base = {
  actorUserId: "actor",
  targetUserId: "target",
  operation: "suspend" as const,
  targetHasRolesManage: false,
  activeRolesManagerCount: 2,
  removesRolesManage: false,
};

describe("managed-user guards", () => {
  it("blocks self suspension", () => {
    expect(assertManagedUserOperation({ ...base, targetUserId: "actor" })).toEqual({
      ok: false,
      code: "self_action_forbidden",
    });
  });

  it("blocks suspending the final active roles manager", () => {
    expect(
      assertManagedUserOperation({
        ...base,
        targetHasRolesManage: true,
        activeRolesManagerCount: 1,
      }),
    ).toEqual({ ok: false, code: "last_admin_forbidden" });
  });

  it("allows changing another user when another manager remains", () => {
    expect(assertManagedUserOperation({ ...base, targetHasRolesManage: true })).toEqual({
      ok: true,
    });
  });
});
