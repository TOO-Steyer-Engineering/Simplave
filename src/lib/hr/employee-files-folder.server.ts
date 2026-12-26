import "server-only";

import { createClient } from "@/lib/database/server";
import { hasAnyPermission } from "@/lib/permissions/permission-checks";
import {
  ensureTenantSpace,
  requireFilesAccess,
  withUserToken,
  type FilesAccess,
} from "@/lib/files/access.server";
import { OcisRequestError } from "@/lib/files/ocis-graph";
import { createFolder } from "@/lib/files/ocis-webdav";
import { Routes } from "@/lib/routes";
import {
  employeeDocumentStoragePath,
  type EmployeeFolderIdentity,
} from "@/lib/hr/employee-document-storage";

async function canOpenEmployeeFilesFolder(
  access: FilesAccess,
  options?: { requireWrite?: boolean },
): Promise<boolean> {
  if (options?.requireWrite && !access.canWrite) return false;
  const supabase = await createClient();
  return hasAnyPermission(supabase, ["hr.read", "hr.write", "hr.manage"]);
}

async function ensureFolderTree(
  access: FilesAccess,
  driveId: string,
  path: string,
): Promise<void> {
  const segments = path.split("/").filter((part) => part !== "");
  await withUserToken(access, async (ctx) => {
    let current = "";
    for (const segment of segments) {
      current = current === "" ? segment : `${current}/${segment}`;
      try {
        await createFolder(ctx.base, ctx.token, driveId, current);
      } catch (error) {
        if (error instanceof OcisRequestError && error.code === "conflict") continue;
        throw error;
      }
    }
  });
}

/**
 * Legt den Mitarbeiterordner im Unternehmens-Space an (best effort).
 */
export async function ensureEmployeeCompanyFolder(
  employee: EmployeeFolderIdentity,
): Promise<void> {
  try {
    const access = await requireFilesAccess();
    if (!(await canOpenEmployeeFilesFolder(access, { requireWrite: true }))) return;
    const driveId = await ensureTenantSpace(access);
    const path = employeeDocumentStoragePath(employee);
    await ensureFolderTree(access, driveId, path);
  } catch (error) {
    console.warn(
      "[hr] Mitarbeiterordner konnte nicht angelegt werden",
      error instanceof Error ? error.message : error,
    );
  }
}

/**
 * Link in Dateien → Unternehmen → Personal/{Mitarbeiterordner}.
 */
export async function loadEmployeeFilesOpenHref(
  employee: EmployeeFolderIdentity,
): Promise<string | null> {
  try {
    const access = await requireFilesAccess();
    if (!(await canOpenEmployeeFilesFolder(access))) return null;
    const driveId = await ensureTenantSpace(access);
    const path = employeeDocumentStoragePath(employee);
    const params = new URLSearchParams({
      driveId,
      path,
    });
    return `${Routes.files.root}?${params.toString()}`;
  } catch {
    return null;
  }
}
