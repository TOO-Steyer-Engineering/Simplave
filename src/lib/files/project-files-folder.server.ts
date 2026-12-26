import "server-only";

import {
  ensureTenantSpace,
  requireFilesAccess,
  withUserToken,
  type FilesAccess,
} from "@/lib/files/access.server";
import { OcisRequestError } from "@/lib/files/ocis-graph";
import { createFolder, putFile } from "@/lib/files/ocis-webdav";
import {
  DEFAULT_PROJECT_FOLDER_TEMPLATE,
  parseProjectFolderTemplate,
  templateChildPath,
} from "@/lib/files/project-folder-template";
import { projectFilesRootPath, projectInternRootPath } from "@/lib/files/project-files-path";
import { createClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";

export type ProjectFilesExplorerContext =
  | { kind: "unavailable" }
  | {
      kind: "ready";
      driveId: string;
      rootPath: string;
      canWrite: boolean;
      canShare: boolean;
      filesOpenHref: string;
    };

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

function filesOpenHref(driveId: string, path: string): string {
  const params = new URLSearchParams({ driveId, path });
  return `${Routes.files.root}?${params.toString()}`;
}

/**
 * Legt den Projektordner und die Vorlagenkinder im Unternehmens-Space an (best effort).
 */
export async function ensureProjectTemplateFolders(projectName: string): Promise<void> {
  try {
    const access = await requireFilesAccess();
    if (!access.canWrite) return;
    const driveId = await ensureTenantSpace(access);
    const supabase = await createClient();
    const { data } = await supabase
      .from("tenant_settings")
      .select("project_folder_template")
      .eq("tenant_id", access.tenantId)
      .maybeSingle();
    const parsed = parseProjectFolderTemplate(data?.project_folder_template);
    const entries = parsed.ok ? parsed.entries : DEFAULT_PROJECT_FOLDER_TEMPLATE;
    await ensureFolderTree(access, driveId, projectFilesRootPath(projectName));
    for (const entry of entries) {
      await ensureFolderTree(access, driveId, templateChildPath(projectName, entry.key));
    }
  } catch (error) {
    console.warn(
      "[projects] Projekt-Ordner-Vorlage konnte nicht angelegt werden",
      error instanceof Error ? error.message : error,
    );
  }
}

/**
 * Legt den Projektordner im Unternehmens-Space an (best effort).
 */
export async function ensureProjectCompanyFolder(projectName: string): Promise<void> {
  return ensureProjectTemplateFolders(projectName);
}

/**
 * Link in Dateien → Unternehmen → Projekte/{Projektordner}.
 */
export async function loadProjectFilesOpenHref(projectName: string): Promise<string | null> {
  try {
    const access = await requireFilesAccess();
    const driveId = await ensureTenantSpace(access);
    return filesOpenHref(driveId, projectFilesRootPath(projectName));
  } catch {
    return null;
  }
}

export async function loadProjectFilesExplorerContext(
  projectName: string,
): Promise<ProjectFilesExplorerContext> {
  try {
    const access = await requireFilesAccess();
    const driveId = await ensureTenantSpace(access);
    const rootPath = projectFilesRootPath(projectName);
    if (access.canWrite) {
      await ensureProjectTemplateFolders(projectName);
    }
    return {
      kind: "ready",
      driveId,
      rootPath,
      canWrite: access.canWrite,
      canShare: access.canShare,
      filesOpenHref: filesOpenHref(driveId, rootPath),
    };
  } catch {
    return { kind: "unavailable" };
  }
}

/**
 * Legt eine Kopie im Projektordner ab, z. B. Pläne unter „Pläne“ und Baustellenfotos unter
 * „Fotos“ (Baustelle Schritt 3). Best effort: Ohne Dateiablage oder Schreibrecht passiert nichts,
 * die Arbeitskopie für Plan und Tagebuch bleibt im Speicher der App.
 */
export async function copyIntoProjectFolder(input: {
  projectName: string;
  folder: string;
  fileName: string;
  body: Uint8Array;
  contentType: string;
  /** In den Intern-Bereich des Projekts (für Externe nicht sichtbar). */
  intern?: boolean;
}): Promise<boolean> {
  try {
    const access = await requireFilesAccess();
    if (!access.canWrite) return false;
    const driveId = await ensureTenantSpace(access);
    const root = input.intern
      ? projectInternRootPath(input.projectName)
      : projectFilesRootPath(input.projectName);
    const folderPath = `${root}/${input.folder}`;
    await ensureFolderTree(access, driveId, folderPath);
    const safeName = input.fileName.replace(/[\\/:*?"<>|]+/g, "_").slice(0, 120) || "datei";
    await withUserToken(access, (ctx) =>
      putFile(ctx.base, ctx.token, driveId, `${folderPath}/${safeName}`, input.body, input.contentType),
    );
    return true;
  } catch (error) {
    console.warn(
      "[projects] Kopie in den Projektordner fehlgeschlagen",
      error instanceof Error ? error.message : error,
    );
    return false;
  }
}
