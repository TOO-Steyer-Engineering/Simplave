import "server-only";

import {
  ensureTenantSpace,
  requireFilesAccess,
  withServiceToken,
  withUserToken,
  type FilesAccess,
} from "@/lib/files/access.server";
import {
  OcisRequestError,
  inviteToItem,
  listItemPermissions,
  listSharedWithMe,
  removeItemPermission,
  resolveShareRoles,
} from "@/lib/files/ocis-graph";
import { createFolder, listFolder, moveEntry } from "@/lib/files/ocis-webdav";
import { ensureProjectTemplateFolders } from "@/lib/files/project-files-folder.server";
import { isInternProjectFolderName } from "@/lib/files/project-folder-template";
import {
  PROJECT_FILES_ROOT,
  projectFilesRootPath,
  projectInternRootPath,
} from "@/lib/files/project-files-path";
import { recipientOcisId, rememberIdentity } from "@/lib/files/share-identities.server";
import { createServiceRoleClient } from "@/lib/database/server";

/**
 * Projektordner für externe Projektmitglieder freigeben.
 *
 * Wer Mitglied eines Projekts ist und keine Rolle im Mandanten hat (externer
 * Mitarbeiter), bekommt den Ordner `Projekte/{Projekt}` in oCIS freigegeben – nicht den
 * Unternehmens-Space. Kaufmännisches liegt daneben in `Projekte/{Projekt}-Intern` und
 * wird nie freigegeben. Wer nicht mehr Mitglied ist, verliert die Freigabe.
 *
 * Läuft im Namen der Person aus dem Team, die Mitglieder pflegt oder den Ordner öffnet:
 * Ordner anlegen und verschieben mit ihrem Token, Freigaben setzen mit der
 * Verwaltungsidentität (Verwalterin des Space – wie beim Beitritt zum Space). Best
 * effort: ein Fehler hier bricht das Speichern der Mitgliedschaft nicht ab.
 */

type ExternalMember = { profileId: string; displayName: string; email: string };

async function loadExternalMembers(tenantId: string, projectId: string): Promise<ExternalMember[]> {
  const service = await createServiceRoleClient();
  const { data: members } = await service
    .from("project_members")
    .select("employee_id")
    .eq("tenant_id", tenantId)
    .eq("project_id", projectId);
  const employeeIds = (members ?? []).map((row) => row.employee_id as string).filter(Boolean);
  if (employeeIds.length === 0) return [];

  const { data: employees } = await service
    .from("hr_core_employees")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .in("id", employeeIds)
    .not("user_id", "is", null);
  const userIds = [...new Set((employees ?? []).map((row) => row.user_id as string))];
  if (userIds.length === 0) return [];

  const { data: roleRows } = await service
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .in("user_id", userIds);
  const withRole = new Set((roleRows ?? []).map((row) => row.user_id as string));
  const externalIds = userIds.filter((id) => !withRole.has(id));
  if (externalIds.length === 0) return [];

  const { data: profiles } = await service
    .from("profiles")
    .select("id, display_name, email, is_active")
    .in("id", externalIds);
  return (profiles ?? [])
    .filter((row) => row.is_active !== false)
    .map((row) => ({
      profileId: row.id as string,
      displayName: ((row.display_name as string | null) ?? "").trim() || ((row.email as string | null) ?? ""),
      email: ((row.email as string | null) ?? "").trim(),
    }))
    .filter((row) => row.email !== "");
}

/** oCIS-Kennungen von Konten dieses Mandanten ohne Rolle (nur deren Freigaben verwaltet dieser Abgleich). */
async function externalOcisIds(tenantId: string): Promise<Map<string, string>> {
  const service = await createServiceRoleClient();
  const { data: identities } = await service
    .schema("files")
    .from("user_identities")
    .select("profile_id, ocis_user_id")
    .eq("tenant_id", tenantId);
  const rows = (identities ?? []) as { profile_id: string; ocis_user_id: string }[];
  if (rows.length === 0) return new Map();
  const { data: roleRows } = await service
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .in(
      "user_id",
      rows.map((row) => row.profile_id),
    );
  const withRole = new Set((roleRows ?? []).map((row) => row.user_id as string));
  return new Map(
    rows.filter((row) => !withRole.has(row.profile_id)).map((row) => [row.ocis_user_id, row.profile_id]),
  );
}

async function ensureFolder(access: FilesAccess, driveId: string, path: string): Promise<void> {
  await withUserToken(access, async (ctx) => {
    try {
      await createFolder(ctx.base, ctx.token, driveId, path);
    } catch (error) {
      if (!(error instanceof OcisRequestError && error.code === "conflict")) throw error;
    }
  });
}

/** Kaufmännische Ordner und Dateien aus dem Projektordner nach `-Intern` verschieben. */
async function moveInternEntries(access: FilesAccess, driveId: string, projectName: string): Promise<void> {
  const root = projectFilesRootPath(projectName);
  const internRoot = projectInternRootPath(projectName);
  const entries = await withUserToken(access, (ctx) => listFolder(ctx.base, ctx.token, driveId, root));
  const toMove = entries.filter((entry) => isInternProjectFolderName(entry.name));
  if (toMove.length === 0) return;
  await ensureFolder(access, driveId, internRoot);
  for (const entry of toMove) {
    try {
      await withUserToken(access, (ctx) =>
        moveEntry(ctx.base, ctx.token, driveId, `${root}/${entry.name}`, `${internRoot}/${entry.name}`),
      );
    } catch (error) {
      // Liegt dort schon etwas gleichen Namens, bleibt der Eintrag stehen; die
      // Baustellenansicht blendet kaufmännische Namen ohnehin aus.
      console.warn(
        "[files] Verschieben nach Intern übersprungen",
        error instanceof Error ? error.message : error,
      );
    }
  }
}

async function projectFolderItemId(
  access: FilesAccess,
  driveId: string,
  projectName: string,
): Promise<string | null> {
  const root = projectFilesRootPath(projectName);
  const entries = await withUserToken(access, (ctx) =>
    listFolder(ctx.base, ctx.token, driveId, PROJECT_FILES_ROOT),
  );
  return entries.find((entry) => entry.path === root && entry.isFolder)?.itemId ?? null;
}

export async function syncProjectMemberFolderShares(input: {
  projectId: string;
  projectName: string;
}): Promise<void> {
  try {
    const access = await requireFilesAccess();
    if (!access.canWrite) return;
    const driveId = await ensureTenantSpace(access);
    const externals = await loadExternalMembers(access.tenantId, input.projectId);

    if (externals.length > 0) {
      await ensureProjectTemplateFolders(input.projectName);
      await moveInternEntries(access, driveId, input.projectName);
    }

    const itemId = await projectFolderItemId(access, driveId, input.projectName);
    if (itemId === null) return;

    const desired = new Map<string, ExternalMember>();
    for (const member of externals) {
      const ocisId = await recipientOcisId({
        id: member.profileId,
        displayName: member.displayName,
        email: member.email,
      });
      await rememberIdentity(access, member.profileId, ocisId);
      desired.set(ocisId, member);
    }
    const managed = await externalOcisIds(access.tenantId);

    await withServiceToken(async (ctx) => {
      const permissions = await listItemPermissions(ctx.base, ctx.serviceToken, driveId, itemId);
      const granted = new Set(permissions.map((permission) => permission.userId).filter(Boolean));

      if ([...desired.keys()].some((id) => !granted.has(id))) {
        const roles = await resolveShareRoles(ctx.base, ctx.serviceToken, "folder");
        const editor = roles.find((role) => role.kind === "editor");
        if (editor) {
          for (const ocisId of desired.keys()) {
            if (granted.has(ocisId)) continue;
            await inviteToItem(ctx.base, ctx.serviceToken, driveId, itemId, ocisId, editor.id);
          }
        }
      }

      // Nur Freigaben an Konten ohne Rolle entziehen, die nicht (mehr) Mitglied sind.
      // Freigaben, die jemand im Team von Hand erteilt hat, bleiben unberührt.
      for (const permission of permissions) {
        if (!permission.userId || desired.has(permission.userId)) continue;
        if (!managed.has(permission.userId)) continue;
        await removeItemPermission(ctx.base, ctx.serviceToken, driveId, itemId, permission.id);
      }
    });
  } catch (error) {
    console.warn(
      "[files] Projektordner-Freigaben konnten nicht abgeglichen werden",
      error instanceof Error ? error.message : error,
    );
  }
}

/**
 * Für das externe Projektmitglied selbst: die eingehende Freigabe seines Projektordners.
 * Liefert den Behälter (driveId) und den Pfad innerhalb der Freigabe.
 */
export async function loadSharedProjectFolder(
  projectName: string,
): Promise<{ driveId: string; rootPath: string; canWrite: boolean } | null> {
  try {
    const access = await requireFilesAccess({ allowShareOnly: true });
    const shares = await withUserToken(access, (ctx) => listSharedWithMe(ctx.base, ctx.token));
    const folderName = projectFilesRootPath(projectName).slice(PROJECT_FILES_ROOT.length + 1);
    const share = shares.find((entry) => entry.name === folderName);
    if (!share) return null;
    // Alle eingehenden Freigaben hängen im selben Behälter; die Freigabe ist dort
    // das erste Pfadsegment.
    return { driveId: share.id, rootPath: share.name, canWrite: access.canWrite };
  } catch {
    return null;
  }
}
