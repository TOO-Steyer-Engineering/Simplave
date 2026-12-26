import type { SupabaseClient } from "@supabase/supabase-js";
import { isStage1ItemType } from "@/lib/work-collections/hub-grouping";
import { resolveCollectionPermission } from "@/lib/work-collections/permission-resolution";
import type {
  CollectionGranteeType,
  CollectionMemberRule,
  CollectionPermission,
  CollectionViewer,
} from "@/lib/work-collections/types";

export { isStage1ItemType };

export type WorkCollectionListRow = {
  id: string;
  name: string;
  description: string | null;
  createdBy: string;
  archivedAt: string | null;
  projectIds: string[];
};

export type WorkCollectionAccess = {
  collection: WorkCollectionListRow;
  permission: CollectionPermission;
};

export type WorkCollectionDbRow = {
  id: string;
  name: string;
  description: string | null;
  created_by: string;
  archived_at: string | null;
};

type WorkCollectionMemberDbRow = {
  collection_id: string;
  grantee_type: string;
  grantee_id: string | null;
  permission: string;
};

type WorkCollectionProjectDbRow = {
  collection_id: string;
  project_id: string;
};

export function mapCollectionRow(row: WorkCollectionDbRow): WorkCollectionListRow {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    createdBy: row.created_by,
    archivedAt: row.archived_at,
    projectIds: [],
  };
}

function mapMemberRow(row: WorkCollectionMemberDbRow): CollectionMemberRule {
  return {
    granteeType: row.grantee_type as CollectionGranteeType,
    granteeId: row.grantee_id,
    permission: row.permission as "read" | "write",
  };
}

export function assertCanWrite(permission: CollectionPermission): boolean {
  return permission === "write";
}

export function isOwnerMember(createdBy: string, rule: CollectionMemberRule): boolean {
  return rule.granteeType === "user" && rule.granteeId === createdBy;
}

export type CollectionMutationError =
  | "forbidden"
  | "not_found"
  | "invalid_grantee"
  | "owner_member"
  | "invalid_item_type"
  | "duplicate_item"
  | "update_failed";

export type CollectionMutationResult =
  | { ok: true }
  | { ok: false; error: CollectionMutationError };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

function isDuplicateError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "23505") return true;
  return (error.message?.toLowerCase().includes("duplicate") ?? false);
}

function mapItemInsertDbError(
  error: { code?: string; message?: string } | null,
): "duplicate_item" | "update_failed" {
  return isDuplicateError(error) ? "duplicate_item" : "update_failed";
}

function validateMemberRule(rule: CollectionMemberRule): "ok" | "invalid_grantee" {
  if (rule.permission !== "read" && rule.permission !== "write") {
    return "invalid_grantee";
  }
  if (rule.granteeType === "everyone") {
    return rule.granteeId === null ? "ok" : "invalid_grantee";
  }
  if (
    rule.granteeType === "user" ||
    rule.granteeType === "role" ||
    rule.granteeType === "department"
  ) {
    return rule.granteeId && isUuid(rule.granteeId) ? "ok" : "invalid_grantee";
  }
  return "invalid_grantee";
}

type WorkCollectionWithTenantDbRow = WorkCollectionDbRow & {
  tenant_id: string;
};

type WorkCollectionMemberFullDbRow = {
  id: string;
  collection_id: string;
  grantee_type: string;
  grantee_id: string | null;
  permission: string;
};

type WorkCollectionItemDbRow = {
  id: string;
  collection_id: string;
};

async function loadCollectionForMutation(
  supabase: SupabaseClient,
  collectionId: string,
  viewer: CollectionViewer,
): Promise<
  | { ok: true; row: WorkCollectionListRow; tenantId: string }
  | { ok: false; error: "not_found" | "forbidden" }
> {
  const { data, error } = await supabase
    .from("work_collections")
    .select("id, name, description, created_by, archived_at, tenant_id")
    .eq("id", collectionId)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: "not_found" };
  }

  const dbRow = data as WorkCollectionWithTenantDbRow;
  const row = mapCollectionRow(dbRow);
  const { membersByCollectionId } = await loadMembersAndProjects(supabase, [collectionId]);
  const members = membersByCollectionId[collectionId] ?? [];
  const permission = resolveRowPermission(row, members, viewer);

  if (!assertCanWrite(permission)) {
    return { ok: false, error: "forbidden" };
  }

  return { ok: true, row, tenantId: dbRow.tenant_id };
}

export type ArchiveWorkCollectionResult =
  | { ok: true }
  | { ok: false; error: "forbidden" | "not_found" | "update_failed" };

/** Mappt Lade-/Update-Phase von archiveWorkCollection ohne Supabase-Mock. */
export function mapArchiveUpdateResult(
  found: boolean,
  updateError: boolean,
): { ok: true } | { ok: false; error: "not_found" | "update_failed" } {
  if (!found) return { ok: false, error: "not_found" };
  if (updateError) return { ok: false, error: "update_failed" };
  return { ok: true };
}

export function filterVisibleCollections(
  rows: WorkCollectionListRow[],
  viewer: CollectionViewer,
  membersByCollectionId: Record<string, CollectionMemberRule[]>,
  opts?: { includeArchived?: boolean },
): WorkCollectionListRow[] {
  const includeArchived = opts?.includeArchived ?? false;

  return rows.filter((row) => {
    const members = membersByCollectionId[row.id] ?? [];
    const permission = resolveCollectionPermission(
      { createdBy: row.createdBy, archivedAt: row.archivedAt, members },
      viewer,
    );
    if (permission === "none") return false;
    if (!includeArchived && row.archivedAt !== null) return false;
    return true;
  });
}

function groupMembersByCollectionId(
  rows: WorkCollectionMemberDbRow[],
): Record<string, CollectionMemberRule[]> {
  const out: Record<string, CollectionMemberRule[]> = {};
  for (const row of rows) {
    const list = out[row.collection_id] ?? [];
    list.push(mapMemberRow(row));
    out[row.collection_id] = list;
  }
  return out;
}

function groupProjectIdsByCollectionId(
  rows: WorkCollectionProjectDbRow[],
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const row of rows) {
    const list = out[row.collection_id] ?? [];
    list.push(row.project_id);
    out[row.collection_id] = list;
  }
  return out;
}

function attachProjectIds(
  row: WorkCollectionListRow,
  projectIdsByCollectionId: Record<string, string[]>,
): WorkCollectionListRow {
  return {
    ...row,
    projectIds: projectIdsByCollectionId[row.id] ?? [],
  };
}

async function loadMembersAndProjects(
  supabase: SupabaseClient,
  collectionIds: string[],
): Promise<{
  membersByCollectionId: Record<string, CollectionMemberRule[]>;
  projectIdsByCollectionId: Record<string, string[]>;
}> {
  if (collectionIds.length === 0) {
    return { membersByCollectionId: {}, projectIdsByCollectionId: {} };
  }

  const [{ data: memberRows, error: memberError }, { data: projectRows, error: projectError }] =
    await Promise.all([
      supabase
        .from("work_collection_members")
        .select("collection_id, grantee_type, grantee_id, permission")
        .in("collection_id", collectionIds),
      supabase
        .from("work_collection_projects")
        .select("collection_id, project_id")
        .in("collection_id", collectionIds),
    ]);

  if (memberError || projectError) {
    return { membersByCollectionId: {}, projectIdsByCollectionId: {} };
  }

  return {
    membersByCollectionId: groupMembersByCollectionId(
      (memberRows ?? []) as WorkCollectionMemberDbRow[],
    ),
    projectIdsByCollectionId: groupProjectIdsByCollectionId(
      (projectRows ?? []) as WorkCollectionProjectDbRow[],
    ),
  };
}

function resolveRowPermission(
  row: WorkCollectionListRow,
  members: CollectionMemberRule[],
  viewer: CollectionViewer,
): CollectionPermission {
  return resolveCollectionPermission(
    { createdBy: row.createdBy, archivedAt: row.archivedAt, members },
    viewer,
  );
}

export async function listWorkCollections(
  supabase: SupabaseClient,
  tenantId: string,
  viewer: CollectionViewer,
  opts?: { includeArchived?: boolean },
): Promise<WorkCollectionListRow[]> {
  const { data, error } = await supabase
    .from("work_collections")
    .select("id, name, description, created_by, archived_at")
    .eq("tenant_id", tenantId);

  if (error || !data) return [];

  const collectionIds = (data as WorkCollectionDbRow[]).map((row) => row.id);
  const { membersByCollectionId, projectIdsByCollectionId } = await loadMembersAndProjects(
    supabase,
    collectionIds,
  );

  const rows = (data as WorkCollectionDbRow[]).map((row) =>
    attachProjectIds(mapCollectionRow(row), projectIdsByCollectionId),
  );

  return filterVisibleCollections(rows, viewer, membersByCollectionId, opts);
}

export async function getWorkCollectionAccess(
  supabase: SupabaseClient,
  id: string,
  viewer: CollectionViewer,
): Promise<WorkCollectionAccess | null> {
  const { data, error } = await supabase
    .from("work_collections")
    .select("id, name, description, created_by, archived_at")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;

  const row = mapCollectionRow(data as WorkCollectionDbRow);
  const { membersByCollectionId, projectIdsByCollectionId } = await loadMembersAndProjects(
    supabase,
    [id],
  );
  const members = membersByCollectionId[id] ?? [];
  const permission = resolveRowPermission(row, members, viewer);
  if (permission === "none") return null;

  return {
    collection: attachProjectIds(row, projectIdsByCollectionId),
    permission,
  };
}

export async function getWorkCollection(
  supabase: SupabaseClient,
  id: string,
  viewer: CollectionViewer,
): Promise<WorkCollectionListRow | null> {
  const access = await getWorkCollectionAccess(supabase, id, viewer);
  return access?.collection ?? null;
}

export async function createWorkCollection(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    createdBy: string;
    name: string;
    description?: string | null;
    projectIds?: string[];
  },
): Promise<{ ok: true; collection: WorkCollectionListRow } | { ok: false; error: string }> {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 80) {
    return { ok: false, error: "invalid_name" };
  }

  const { data, error } = await supabase
    .from("work_collections")
    .insert({
      tenant_id: input.tenantId,
      created_by: input.createdBy,
      name,
      description: input.description?.trim() || null,
    })
    .select("id, name, description, created_by, archived_at")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "insert_failed" };
  }

  const projectIds = input.projectIds ?? [];
  const collectionId = (data as WorkCollectionDbRow).id;
  if (projectIds.length > 0) {
    const { error: projectError } = await supabase.from("work_collection_projects").insert(
      projectIds.map((projectId) => ({
        collection_id: collectionId,
        project_id: projectId,
        tenant_id: input.tenantId,
      })),
    );
    if (projectError) {
      await supabase
        .from("work_collections")
        .delete()
        .eq("id", collectionId)
        .eq("created_by", input.createdBy);
      return { ok: false, error: projectError.message };
    }
  }

  const collection = attachProjectIds(mapCollectionRow(data as WorkCollectionDbRow), {
    [collectionId]: projectIds,
  });

  return { ok: true, collection };
}

export async function archiveWorkCollection(
  supabase: SupabaseClient,
  id: string,
  viewer: CollectionViewer,
): Promise<ArchiveWorkCollectionResult> {
  const { data, error } = await supabase
    .from("work_collections")
    .select("id, name, description, created_by, archived_at")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return mapArchiveUpdateResult(false, false);
  }

  const row = mapCollectionRow(data as WorkCollectionDbRow);
  const { membersByCollectionId } = await loadMembersAndProjects(supabase, [id]);
  const members = membersByCollectionId[id] ?? [];
  const permission = resolveRowPermission(row, members, viewer);

  if (!assertCanWrite(permission)) {
    return { ok: false, error: "forbidden" };
  }

  const { error: updateError } = await supabase
    .from("work_collections")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id);

  return mapArchiveUpdateResult(true, !!updateError);
}

export async function addCollectionMember(
  supabase: SupabaseClient,
  collectionId: string,
  viewer: CollectionViewer,
  rule: CollectionMemberRule,
): Promise<CollectionMutationResult> {
  if (validateMemberRule(rule) !== "ok") {
    return { ok: false, error: "invalid_grantee" };
  }

  const loaded = await loadCollectionForMutation(supabase, collectionId, viewer);
  if (!loaded.ok) {
    return { ok: false, error: loaded.error };
  }

  const { error } = await supabase.from("work_collection_members").insert({
    tenant_id: loaded.tenantId,
    collection_id: collectionId,
    grantee_type: rule.granteeType,
    grantee_id: rule.granteeId,
    permission: rule.permission,
  });

  if (error) {
    return { ok: false, error: "update_failed" };
  }

  return { ok: true };
}

export async function removeCollectionMember(
  supabase: SupabaseClient,
  memberId: string,
  viewer: CollectionViewer,
): Promise<CollectionMutationResult> {
  const { data: memberData, error: memberError } = await supabase
    .from("work_collection_members")
    .select("id, collection_id, grantee_type, grantee_id, permission")
    .eq("id", memberId)
    .maybeSingle();

  if (memberError || !memberData) {
    return { ok: false, error: "not_found" };
  }

  const memberRow = memberData as WorkCollectionMemberFullDbRow;
  const rule = mapMemberRow(memberRow);

  const { data: collectionData, error: collectionError } = await supabase
    .from("work_collections")
    .select("id, name, description, created_by, archived_at")
    .eq("id", memberRow.collection_id)
    .maybeSingle();

  if (collectionError || !collectionData) {
    return { ok: false, error: "not_found" };
  }

  const row = mapCollectionRow(collectionData as WorkCollectionDbRow);
  const { membersByCollectionId } = await loadMembersAndProjects(supabase, [memberRow.collection_id]);
  const members = membersByCollectionId[memberRow.collection_id] ?? [];
  const permission = resolveRowPermission(row, members, viewer);

  if (!assertCanWrite(permission)) {
    return { ok: false, error: "forbidden" };
  }

  if (isOwnerMember(row.createdBy, rule)) {
    return { ok: false, error: "owner_member" };
  }

  const { error: deleteError } = await supabase
    .from("work_collection_members")
    .delete()
    .eq("id", memberId);

  if (deleteError) {
    return { ok: false, error: "update_failed" };
  }

  return { ok: true };
}

export async function addCollectionItem(
  supabase: SupabaseClient,
  collectionId: string,
  viewer: CollectionViewer,
  item: { itemType: string; itemId: string },
): Promise<CollectionMutationResult> {
  if (!isStage1ItemType(item.itemType)) {
    return { ok: false, error: "invalid_item_type" };
  }

  const loaded = await loadCollectionForMutation(supabase, collectionId, viewer);
  if (!loaded.ok) {
    return { ok: false, error: loaded.error };
  }

  const { error } = await supabase.from("work_collection_items").insert({
    tenant_id: loaded.tenantId,
    collection_id: collectionId,
    item_type: item.itemType,
    item_id: item.itemId,
    sort_order: 100,
    added_by: viewer.userId,
  });

  if (error) {
    return { ok: false, error: mapItemInsertDbError(error) };
  }

  return { ok: true };
}

export async function removeCollectionItem(
  supabase: SupabaseClient,
  itemId: string,
  viewer: CollectionViewer,
): Promise<CollectionMutationResult> {
  const { data: itemData, error: itemError } = await supabase
    .from("work_collection_items")
    .select("id, collection_id")
    .eq("id", itemId)
    .maybeSingle();

  if (itemError || !itemData) {
    return { ok: false, error: "not_found" };
  }

  const itemRow = itemData as WorkCollectionItemDbRow;
  const loaded = await loadCollectionForMutation(supabase, itemRow.collection_id, viewer);
  if (!loaded.ok) {
    return { ok: false, error: loaded.error };
  }

  const { error: deleteError } = await supabase
    .from("work_collection_items")
    .delete()
    .eq("id", itemId);

  if (deleteError) {
    return { ok: false, error: "update_failed" };
  }

  return { ok: true };
}

export async function setCollectionProjects(
  supabase: SupabaseClient,
  collectionId: string,
  viewer: CollectionViewer,
  projectIds: string[],
): Promise<CollectionMutationResult> {
  const loaded = await loadCollectionForMutation(supabase, collectionId, viewer);
  if (!loaded.ok) {
    return { ok: false, error: loaded.error };
  }

  const { data: currentRows, error: loadError } = await supabase
    .from("work_collection_projects")
    .select("project_id")
    .eq("collection_id", collectionId);

  if (loadError) {
    return { ok: false, error: "update_failed" };
  }

  const previousIds = (currentRows ?? []).map((row) => row.project_id as string);
  const nextIds = [...new Set(projectIds)];
  const toAdd = nextIds.filter((id) => !previousIds.includes(id));
  const toRemove = previousIds.filter((id) => !nextIds.includes(id));

  if (toAdd.length > 0) {
    const { error: insertError } = await supabase.from("work_collection_projects").insert(
      toAdd.map((projectId) => ({
        collection_id: collectionId,
        project_id: projectId,
        tenant_id: loaded.tenantId,
      })),
    );
    if (insertError) {
      return { ok: false, error: "update_failed" };
    }
  }

  if (toRemove.length > 0) {
    const { error: deleteError } = await supabase
      .from("work_collection_projects")
      .delete()
      .eq("collection_id", collectionId)
      .in("project_id", toRemove);

    if (deleteError) {
      if (toAdd.length > 0) {
        await supabase
          .from("work_collection_projects")
          .delete()
          .eq("collection_id", collectionId)
          .in("project_id", toAdd);
      }
      return { ok: false, error: "update_failed" };
    }
  }

  return { ok: true };
}
