import type { SupabaseClient } from "@supabase/supabase-js";
import { FilesPathError, normalizeRelativePath } from "@/lib/files/ocis-paths";

export const TASK_FILE_LINK_MAX_COUNT = 20;

export type TenantTaskFileLinkKind = "ocis" | "project_document";

export type TenantTaskFileLink = {
  id: string;
  taskId: string;
  kind: TenantTaskFileLinkKind;
  driveId: string | null;
  path: string | null;
  itemId: string | null;
  projectDocumentId: string | null;
  displayName: string;
};

export type AddTenantTaskFileLinkInput = {
  tenantId: string;
  taskId: string;
  createdBy: string;
  kind: TenantTaskFileLinkKind;
  driveId?: string;
  path?: string;
  itemId?: string | null;
  projectDocumentId?: string;
  displayName: string;
  isFolder?: boolean;
};

export type TaskFileCellSummary = {
  attachmentCount: number;
  attachmentNames: string[];
  links: TenantTaskFileLink[];
};

const TASK_ATTACHMENT_DOCUMENT_TYPE = "tenant_task";

type TenantTaskFileLinkRow = {
  id: string;
  task_id: string;
  kind: TenantTaskFileLinkKind;
  drive_id: string | null;
  path: string | null;
  item_id: string | null;
  project_document_id: string | null;
  display_name: string;
};

function mapTenantTaskFileLinkRow(row: TenantTaskFileLinkRow): TenantTaskFileLink {
  return {
    id: row.id,
    taskId: row.task_id,
    kind: row.kind,
    driveId: row.drive_id,
    path: row.path,
    itemId: row.item_id,
    projectDocumentId: row.project_document_id,
    displayName: row.display_name,
  };
}

function normalizeOcisPath(path: string | undefined): string | null {
  try {
    const normalized = normalizeRelativePath(path ?? "");
    return normalized === "" ? null : normalized;
  } catch (error) {
    if (error instanceof FilesPathError) return null;
    throw error;
  }
}

function buildInsertRow(
  input: AddTenantTaskFileLinkInput,
):
  | { ok: true; row: Record<string, unknown> }
  | { ok: false; error: "invalid_link" } {
  const displayName = input.displayName.trim();
  if (!displayName) return { ok: false, error: "invalid_link" };

  if (input.kind === "ocis") {
    const driveId = input.driveId?.trim() ?? "";
    const path = normalizeOcisPath(input.path);
    if (!driveId || !path) return { ok: false, error: "invalid_link" };

    const itemId = input.itemId?.trim() || null;
    return {
      ok: true,
      row: {
        tenant_id: input.tenantId,
        task_id: input.taskId,
        created_by: input.createdBy,
        kind: "ocis",
        drive_id: driveId,
        path,
        item_id: itemId,
        project_document_id: null,
        display_name: displayName,
      },
    };
  }

  const projectDocumentId = input.projectDocumentId?.trim() ?? "";
  if (!projectDocumentId) return { ok: false, error: "invalid_link" };

  return {
    ok: true,
    row: {
      tenant_id: input.tenantId,
      task_id: input.taskId,
      created_by: input.createdBy,
      kind: "project_document",
      drive_id: null,
      path: null,
      item_id: null,
      project_document_id: projectDocumentId,
      display_name: displayName,
    },
  };
}

export async function addTenantTaskFileLink(
  supabase: SupabaseClient,
  input: AddTenantTaskFileLinkInput,
  currentCount: number,
): Promise<
  | { ok: true; link: TenantTaskFileLink }
  | { ok: false; error: "file_link_limit" | "folder_not_allowed" | "invalid_link" | string }
> {
  if (input.isFolder) return { ok: false, error: "folder_not_allowed" };
  if (currentCount >= TASK_FILE_LINK_MAX_COUNT) return { ok: false, error: "file_link_limit" };

  const built = buildInsertRow(input);
  if (!built.ok) return built;

  const { data, error } = await supabase
    .from("tenant_task_file_links")
    .insert(built.row)
    .select("*")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };
  return { ok: true, link: mapTenantTaskFileLinkRow(data as TenantTaskFileLinkRow) };
}

export async function listTenantTaskFileLinks(
  supabase: SupabaseClient,
  tenantId: string,
  taskId: string,
): Promise<TenantTaskFileLink[]> {
  const { data, error } = await supabase
    .from("tenant_task_file_links")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("task_id", taskId)
    .order("created_at", { ascending: true });

  if (error || !data) return [];
  return (data as TenantTaskFileLinkRow[]).map(mapTenantTaskFileLinkRow);
}

export async function removeTenantTaskFileLink(
  supabase: SupabaseClient,
  tenantId: string,
  linkId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("tenant_task_file_links")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("id", linkId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export function formatTaskFileCellLabel(
  _attachmentCount: number,
  _links: TenantTaskFileLink[],
  _singleName: string | null,
): string {
  return "";
}

export function taskFileCellHasFiles(summary: TaskFileCellSummary): boolean {
  return summary.attachmentCount + summary.links.length > 0;
}

export async function listTaskFileSummaries(
  supabase: SupabaseClient,
  tenantId: string,
  taskIds: string[],
): Promise<Record<string, TaskFileCellSummary>> {
  const result: Record<string, TaskFileCellSummary> = {};
  if (taskIds.length === 0) return result;

  for (const taskId of taskIds) {
    result[taskId] = { attachmentCount: 0, attachmentNames: [], links: [] };
  }

  const { data: linkRows } = await supabase
    .from("tenant_task_file_links")
    .select("*")
    .eq("tenant_id", tenantId)
    .in("task_id", taskIds)
    .order("created_at", { ascending: true });

  for (const row of (linkRows ?? []) as TenantTaskFileLinkRow[]) {
    const summary = result[row.task_id];
    if (!summary) continue;
    summary.links.push(mapTenantTaskFileLinkRow(row));
  }

  const attachmentPrefixBase = `finance-documents/${tenantId}/${TASK_ATTACHMENT_DOCUMENT_TYPE}/`;
  const taskIdByPrefix = new Map(
    taskIds.map((taskId) => [`${attachmentPrefixBase}${taskId}/`, taskId] as const),
  );
  const OR_CHUNK_SIZE = 40;

  for (let offset = 0; offset < taskIds.length; offset += OR_CHUNK_SIZE) {
    const chunk = taskIds.slice(offset, offset + OR_CHUNK_SIZE);
    const orFilter = chunk
      .map((taskId) => `storage_path.like.${attachmentPrefixBase}${taskId}/%`)
      .join(",");

    const { data: fileRows } = await supabase
      .schema("core")
      .from("files")
      .select("storage_path, file_name")
      .eq("tenant_id", tenantId)
      .or(orFilter);

    for (const row of fileRows ?? []) {
      const storagePath = row.storage_path as string | null;
      const fileName = row.file_name as string | null;
      if (!storagePath || !fileName) continue;

      let taskId: string | undefined;
      for (const [prefix, id] of taskIdByPrefix) {
        if (storagePath.startsWith(prefix)) {
          taskId = id;
          break;
        }
      }
      const summary = taskId ? result[taskId] : undefined;
      if (!summary) continue;
      summary.attachmentCount += 1;
      summary.attachmentNames.push(fileName);
    }
  }

  return result;
}
