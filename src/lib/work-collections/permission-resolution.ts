/**
 * Reine Rechteauflösung fuer Team-Sammlungen.
 *
 * Verbindlich ist die RLS-Policy in der Datenbank; diese Fassung sagt der
 * Oberflaeche voraus, welche Knoepfe aktiv sein duerfen.
 */
import type {
  CollectionMemberRule,
  CollectionPermission,
  CollectionViewer,
} from "@/lib/work-collections/types";

const RANK: Record<CollectionPermission, number> = { none: 0, read: 1, write: 2 };

function higher(a: CollectionPermission, b: CollectionPermission): CollectionPermission {
  return RANK[a] >= RANK[b] ? a : b;
}

function granteeMatches(member: CollectionMemberRule, viewer: CollectionViewer): boolean {
  switch (member.granteeType) {
    case "everyone":
      return true;
    case "user":
      return member.granteeId === viewer.userId;
    case "role":
      return member.granteeId !== null && viewer.roleIds.includes(member.granteeId);
    case "department":
      return member.granteeId !== null && viewer.departmentId === member.granteeId;
    default:
      return false;
  }
}

function fromMembers(
  members: CollectionMemberRule[],
  viewer: CollectionViewer,
): CollectionPermission {
  let result: CollectionPermission = "none";
  for (const member of members) {
    if (!granteeMatches(member, viewer)) continue;
    result = higher(result, member.permission);
  }
  return result;
}

function capArchived(permission: CollectionPermission): CollectionPermission {
  return permission === "write" ? "read" : permission;
}

export function resolveCollectionPermission(
  input: {
    createdBy: string;
    archivedAt: string | null;
    members: CollectionMemberRule[];
  },
  viewer: CollectionViewer,
): CollectionPermission {
  let result = fromMembers(input.members, viewer);

  if (input.createdBy === viewer.userId) {
    result = higher(result, "write");
  }
  if (viewer.canManageCollections) {
    result = higher(result, "write");
  }

  if (input.archivedAt !== null) {
    result = capArchived(result);
  }

  return result;
}
