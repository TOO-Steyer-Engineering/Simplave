import type { SupabaseClient } from "@supabase/supabase-js";
import { parentPathOf } from "@/lib/files/ocis-paths";
import { listFolder } from "@/lib/files/ocis-webdav";
import {
  projectFileSearchHref,
  resolveProjectIdForFilesKey,
  splitProjectSpacePath,
} from "@/lib/search/project-search-scope";
import { searchFileEntityId } from "@/lib/search/search-file-entity-id.server";

export async function syncProjectFileSearchIndex(input: {
  supabase: SupabaseClient;
  tenantId: string;
  spacePath: string;
  itemId: string | null;
  isFolder: boolean;
  op: "upsert" | "delete";
  projectId?: string | null;
}): Promise<void> {
  if (input.isFolder || !input.itemId) return;
  const split = splitProjectSpacePath(input.spacePath);
  if (!split) return;

  const entityId = searchFileEntityId(input.itemId);
  try {
    if (input.op === "delete") {
      await input.supabase.rpc("delete_file_document", { p_entity_id: entityId });
      return;
    }

    let projectId = input.projectId ?? null;
    if (!projectId) {
      const { data } = await input.supabase
        .from("projects")
        .select("id, name")
        .eq("tenant_id", input.tenantId);
      const rows = Array.isArray(data) ? data : [];
      projectId = resolveProjectIdForFilesKey(
        rows.map((row) => ({ id: String(row.id), name: String(row.name ?? "") })),
        split.projectKey,
      );
    }
    if (!projectId) return;

    const name = split.relative.includes("/")
      ? split.relative.slice(split.relative.lastIndexOf("/") + 1)
      : split.relative;
    if (!name) return;

    await input.supabase.rpc("upsert_file_document", {
      p_project_id: projectId,
      p_entity_id: entityId,
      p_title: name,
      p_subtitle: split.relative,
      p_href: projectFileSearchHref(projectId, split.relative),
    });
  } catch (error) {
    console.error("syncProjectFileSearchIndex", error);
  }
}

export async function syncSpacePathAfterWrite(opts: {
  supabase: SupabaseClient;
  tenantId: string;
  base: string;
  token: string;
  driveId: string;
  path: string;
  op: "upsert" | "delete";
  knownItemId?: string | null;
  projectId?: string | null;
}): Promise<void> {
  try {
    let itemId = opts.knownItemId ?? null;
    let isFolder = false;
    if (!itemId) {
      const parent = parentPathOf(opts.path);
      const listed = await listFolder(opts.base, opts.token, opts.driveId, parent);
      const entry = listed.find((e) => e.path === opts.path);
      if (!entry) {
        if (opts.op === "delete") return;
        return;
      }
      itemId = entry.itemId;
      isFolder = entry.isFolder;
    }
    await syncProjectFileSearchIndex({
      supabase: opts.supabase,
      tenantId: opts.tenantId,
      spacePath: opts.path,
      itemId,
      isFolder,
      op: opts.op,
      projectId: opts.projectId,
    });
  } catch (error) {
    console.error("syncSpacePathAfterWrite", error);
  }
}
