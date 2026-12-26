import type { ManagedRole, ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";

type RoleRemovalUser = Pick<ManagedUserDetail, "roleIds" | "accessRows" | "hasRolesManage">;

/** Spiegelt `targetKeepsRolesManageWithoutRole` — ohne DB-Roundtrip für die UI. */
export function userKeepsRolesManageWithoutRole(
  user: RoleRemovalUser,
  excludedRoleId: string,
  roles: ManagedRole[],
): boolean {
  const rolesManageRow = user.accessRows.find(
    (row) => row.permission_key === "roles.manage",
  );
  if (rolesManageRow?.source === "override_grant" && rolesManageRow.granted) {
    return true;
  }
  if (rolesManageRow?.source === "override_deny" && !rolesManageRow.granted) {
    return false;
  }

  const roleById = new Map(roles.map((role) => [role.id, role]));
  return user.roleIds.some(
    (roleId) =>
      roleId !== excludedRoleId && roleById.get(roleId)?.grantsRolesManage === true,
  );
}

/** Spiegelt die Server-Guard in `removeUserRole` — pro Rolle, nicht pauschal. */
export function isManagedUserRoleRemovalBlocked(input: {
  roleId: string;
  user: RoleRemovalUser;
  roles: ManagedRole[];
  activeRolesManagerCount: number;
  pending?: boolean;
}): boolean {
  if (input.pending) return true;

  const role = input.roles.find((item) => item.id === input.roleId);
  if (!role?.grantsRolesManage) return false;
  if (!input.user.hasRolesManage || input.activeRolesManagerCount > 1) return false;

  return !userKeepsRolesManageWithoutRole(input.user, input.roleId, input.roles);
}

export function hasProtectedAssignedRole(input: {
  user: RoleRemovalUser;
  roles: ManagedRole[];
  activeRolesManagerCount: number;
  pending?: boolean;
}): boolean {
  return input.user.roleIds.some((roleId) =>
    isManagedUserRoleRemovalBlocked({ ...input, roleId }),
  );
}
