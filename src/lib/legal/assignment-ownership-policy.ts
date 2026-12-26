/**
 * P2.13: Assignment Policy & Guard Rules
 */

export type AssignmentAction = "assign" | "reassign" | "unassign" | "self_assign";

export function isAssignmentTransitionAllowed(input: {
  action: AssignmentAction;
  actorUserId: string;
  currentAssigneeUserId: string | null;
  nextAssigneeUserId: string | null;
  hasLegalAdminPermission: boolean;
}): boolean {
  const { action, actorUserId, currentAssigneeUserId, nextAssigneeUserId, hasLegalAdminPermission } = input;
  if (!hasLegalAdminPermission) return false;

  if (action === "self_assign") {
    return nextAssigneeUserId === actorUserId;
  }
  if (action === "assign") {
    return currentAssigneeUserId === null && nextAssigneeUserId !== null;
  }
  if (action === "reassign") {
    return currentAssigneeUserId !== null && nextAssigneeUserId !== null && currentAssigneeUserId !== nextAssigneeUserId;
  }
  if (action === "unassign") {
    return currentAssigneeUserId !== null && nextAssigneeUserId === null;
  }
  return false;
}

