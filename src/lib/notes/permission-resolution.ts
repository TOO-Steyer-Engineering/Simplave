/**
 * Reine Rechteauflösung fuer Notizen und Ordner.
 *
 * Verbindlich ist die RLS-Policy in der Datenbank; diese Fassung sagt der
 * Oberflaeche voraus, welche Knoepfe aktiv sein duerfen, ohne fuer jede
 * Schaltflaeche nachzufragen. Beide werden gegen PERMISSION_CASES geprueft.
 */
import type {
  NoteFolderSubject,
  NotePermission,
  NoteShareRule,
  NoteSubject,
  NoteViewerContext,
} from "@/lib/notes/types";

const RANK: Record<NotePermission, number> = { none: 0, read: 1, write: 2 };

function higher(a: NotePermission, b: NotePermission): NotePermission {
  return RANK[a] >= RANK[b] ? a : b;
}

function granteeMatches(share: NoteShareRule, viewer: NoteViewerContext): boolean {
  switch (share.granteeType) {
    case "everyone":
      return true;
    case "user":
      return share.granteeId === viewer.userId;
    case "role":
      return share.granteeId !== null && viewer.roleIds.includes(share.granteeId);
    case "department":
      return share.granteeId !== null && viewer.departmentId === share.granteeId;
    default:
      return false;
  }
}

function fromShares(
  shares: NoteShareRule[],
  viewer: NoteViewerContext,
  folderIds: string[],
  noteId: string | null,
): NotePermission {
  let result: NotePermission = "none";
  for (const share of shares) {
    if (!granteeMatches(share, viewer)) continue;
    const applies =
      share.targetType === "folder"
        ? folderIds.includes(share.targetId)
        : noteId !== null && share.targetId === noteId;
    if (applies) result = higher(result, share.permission);
  }
  return result;
}

export function resolveFolderPermission(
  folder: NoteFolderSubject,
  viewer: NoteViewerContext,
  shares: NoteShareRule[],
): NotePermission {
  if (folder.ownerId !== null && folder.ownerId === viewer.userId) return "write";
  if (viewer.canManageNotes && folder.scope === "company") return "write";
  return fromShares(shares, viewer, [...folder.ancestorIds, folder.id], null);
}

export function resolveNotePermission(
  note: NoteSubject,
  viewer: NoteViewerContext,
  shares: NoteShareRule[],
): NotePermission {
  if (note.ownerId === viewer.userId) return "write";
  if (viewer.canManageNotes && note.folder.scope === "company") return "write";

  const folderIds = note.inheritShares
    ? [...note.folder.ancestorIds, note.folder.id]
    : [];
  return fromShares(shares, viewer, folderIds, note.id);
}
