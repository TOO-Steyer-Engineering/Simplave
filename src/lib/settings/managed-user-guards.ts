export type ManagedUserOperation =
  | "suspend"
  | "delete"
  | "remove_roles_manage"
  | "revoke_sessions"
  | "update_profile"
  | "update_email";

export type ManagedUserGuardResult =
  | { ok: true }
  | { ok: false; code: "self_action_forbidden" | "last_admin_forbidden" };

export function assertManagedUserOperation(input: {
  actorUserId: string;
  targetUserId: string;
  operation: ManagedUserOperation;
  targetHasRolesManage: boolean;
  activeRolesManagerCount: number;
  removesRolesManage: boolean;
}): ManagedUserGuardResult {
  const destructiveSelfAction =
    input.operation === "suspend" ||
    input.operation === "delete" ||
    input.operation === "remove_roles_manage";
  if (destructiveSelfAction && input.actorUserId === input.targetUserId) {
    return { ok: false, code: "self_action_forbidden" };
  }
  const removesLastManager =
    input.targetHasRolesManage &&
    input.activeRolesManagerCount <= 1 &&
    (input.operation === "suspend" ||
      input.operation === "delete" ||
      input.operation === "remove_roles_manage" ||
      input.removesRolesManage);
  return removesLastManager ? { ok: false, code: "last_admin_forbidden" } : { ok: true };
}
