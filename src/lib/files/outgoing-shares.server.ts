/**
 * Ausgehende Freigaben der angemeldeten Person -- eine Stelle fuer Route und Atlas.
 */
import "server-only";

import { ensureTenantSpace, withUserToken, type FilesAccess } from "@/lib/files/access.server";
import {
  listItemPermissions,
  listMyDrives,
  listSharedByMe,
  resolveShareRoles,
  type OcisOutgoingPermission,
} from "@/lib/files/ocis-graph";
import type { FilesOutgoingShare, FilesOutgoingShareRole } from "@/lib/files/outgoing-space";
import { actorOcisId, namesByOcisUserId } from "@/lib/files/share-identities.server";

const PERSONAL_DRIVE_TYPE = "personal";

function spaceKindOf(
  driveId: string,
  personalId: string | null,
  companyId: string,
): FilesOutgoingShare["spaceKind"] {
  if (driveId === personalId) return "personal";
  if (driveId === companyId) return "company";
  return "shared";
}

export async function listOutgoingShares(access: FilesAccess): Promise<FilesOutgoingShare[]> {
  const own = await withUserToken(access, (ctx) => listMyDrives(ctx.base, ctx.token));
  const companyId = await ensureTenantSpace(access, own);
  const personalId = own.find((drive) => drive.driveType === PERSONAL_DRIVE_TYPE)?.id ?? null;

  const items = await withUserToken(access, (ctx) => listSharedByMe(ctx.base, ctx.token));

  const permissionsByItem = new Map<string, OcisOutgoingPermission[]>();
  await withUserToken(access, async (ctx) => {
    for (const item of items) {
      if (item.permissions.length > 0) {
        permissionsByItem.set(item.itemId, item.permissions);
        continue;
      }
      const fetched = await listItemPermissions(ctx.base, ctx.token, item.driveId, item.itemId);
      permissionsByItem.set(
        item.itemId,
        fetched.map((permission) => ({ ...permission, displayName: null })),
      );
    }
  });

  const ownOcisId = await actorOcisId(access);
  const userIds = [
    ...new Set(
      [...permissionsByItem.values()]
        .flat()
        .map((permission) => permission.userId)
        .filter((id): id is string => id !== null && id !== ownOcisId),
    ),
  ];
  const names = await namesByOcisUserId(access, userIds);

  const [fileRoles, folderRoles] = await withUserToken(access, (ctx) =>
    Promise.all([
      resolveShareRoles(ctx.base, ctx.token, "file"),
      resolveShareRoles(ctx.base, ctx.token, "folder"),
    ]),
  );
  const fileKind = new Map(fileRoles.map((role) => [role.id, role.kind]));
  const folderKind = new Map(folderRoles.map((role) => [role.id, role.kind]));

  const shares: FilesOutgoingShare[] = [];
  for (const item of items) {
    const kindByRole = item.isFolder ? folderKind : fileKind;
    const recipients = (permissionsByItem.get(item.itemId) ?? [])
      .filter((permission): permission is OcisOutgoingPermission & { userId: string } =>
        permission.userId !== null && permission.userId !== ownOcisId,
      )
      .map((permission) => ({
        permissionId: permission.id,
        displayName: names.get(permission.userId) || permission.displayName || "",
        role: (permission.roleId === null ? null : kindByRole.get(permission.roleId) ?? null) as
          | FilesOutgoingShareRole
          | null,
      }));
    if (recipients.length === 0) continue;
    shares.push({
      driveId: item.driveId,
      path: item.path,
      name: item.name,
      isFolder: item.isFolder,
      spaceKind: spaceKindOf(item.driveId, personalId, companyId),
      recipients,
    });
  }
  return shares;
}

function roleWord(role: FilesOutgoingShareRole | null): string {
  if (role === "editor") return "Bearbeiten";
  if (role === "viewer") return "Ansehen";
  return "—";
}

/** Kurzer Schnappschuss fuer Atlas -- gleicher Inhalt wie die Tabelle. */
export function formatOutgoingSharesForAtlas(shares: FilesOutgoingShare[]): string {
  if (shares.length === 0) return "DATEIFREIGABEN (von dir): keine.";
  const lines = shares.flatMap((share) =>
    share.recipients.map(
      (recipient) =>
        `- ${share.name} | ${recipient.displayName || "—"} | ${roleWord(recipient.role)}`,
    ),
  );
  return [`DATEIFREIGABEN (von dir, ${shares.length}):`, ...lines].join("\n");
}
