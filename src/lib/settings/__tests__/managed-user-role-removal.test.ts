import { describe, expect, it } from "vitest";

import type { ManagedRole, ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import {
  hasProtectedAssignedRole,
  isManagedUserRoleRemovalBlocked,
  userKeepsRolesManageWithoutRole,
} from "@/lib/settings/managed-user-role-removal";

const roles: ManagedRole[] = [
  {
    id: "admin",
    name: "Administrator",
    isSystem: true,
    assignmentCount: 1,
    permissionCount: 10,
    grantsRolesManage: true,
  },
  {
    id: "hr",
    name: "hr",
    isSystem: false,
    assignmentCount: 1,
    permissionCount: 3,
    grantsRolesManage: false,
  },
];

const baseUser: Pick<ManagedUserDetail, "roleIds" | "accessRows" | "hasRolesManage"> = {
  roleIds: ["admin", "hr"],
  hasRolesManage: true,
  accessRows: [
    {
      permission_key: "roles.manage",
      permission_id: "perm-roles-manage",
      granted: true,
      source: "role",
    },
  ],
};

describe("managed-user-role-removal", () => {
  it("keeps roles.manage when another admin role remains", () => {
    expect(userKeepsRolesManageWithoutRole(baseUser, "hr", roles)).toBe(true);
  });

  it("blocks only the last admin role for the sole roles manager", () => {
    expect(
      isManagedUserRoleRemovalBlocked({
        roleId: "admin",
        user: baseUser,
        roles,
        activeRolesManagerCount: 1,
      }),
    ).toBe(true);
    expect(
      isManagedUserRoleRemovalBlocked({
        roleId: "hr",
        user: baseUser,
        roles,
        activeRolesManagerCount: 1,
      }),
    ).toBe(false);
  });

  it("allows removing admin roles when another active manager exists", () => {
    expect(
      isManagedUserRoleRemovalBlocked({
        roleId: "admin",
        user: baseUser,
        roles,
        activeRolesManagerCount: 2,
      }),
    ).toBe(false);
  });

  it("shows the last-manager hint only when a protected role remains", () => {
    expect(
      hasProtectedAssignedRole({
        user: baseUser,
        roles,
        activeRolesManagerCount: 1,
      }),
    ).toBe(true);
    expect(
      hasProtectedAssignedRole({
        user: { ...baseUser, roleIds: ["hr"] },
        roles,
        activeRolesManagerCount: 1,
      }),
    ).toBe(false);
  });
});
