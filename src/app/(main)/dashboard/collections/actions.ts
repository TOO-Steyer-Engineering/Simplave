"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
  hasPermission,
  PERMISSION_KEYS,
} from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { createNoteAndLink, deleteNote } from "@/app/(main)/dashboard/notes/actions";
import { Routes } from "@/lib/routes";
import { createTenantTask } from "@/lib/tasks/tenant-tasks-service";
import {
  addCollectionItem,
  addCollectionMember,
  archiveWorkCollection,
  assertCanWrite,
  createWorkCollection,
  getWorkCollection,
  getWorkCollectionAccess,
  removeCollectionItem,
  removeCollectionMember,
  setCollectionProjects,
} from "@/lib/work-collections/collection-service";
import type { CollectionGranteeType, CollectionViewer } from "@/lib/work-collections/types";

export type CollectionActionResult = { ok: true } | { ok: false; error: string };

type CollectionContext =
  | { ok: false; error: "auth" | "no_tenant" | "forbidden" }
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createClient>>;
      tenantId: string;
      userId: string;
      viewer: CollectionViewer;
    };

export async function loadCollectionViewer(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  userId: string,
): Promise<CollectionViewer> {
  const [canManageCollections, roleResult, deptResult] = await Promise.all([
    hasPermission(supabase, PERMISSION_KEYS.COLLECTIONS_MANAGE),
    supabase.from("user_roles").select("role_id").eq("user_id", userId).eq("tenant_id", tenantId),
    supabase
      .from("hr_core_employees")
      .select("department_id")
      .eq("user_id", userId)
      .eq("tenant_id", tenantId)
      .maybeSingle(),
  ]);

  const roleIds = (roleResult.data ?? [])
    .map((row) => row.role_id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);

  const departmentId =
    typeof deptResult.data?.department_id === "string" ? deptResult.data.department_id : null;

  return {
    userId,
    roleIds,
    departmentId,
    canManageCollections,
  };
}

async function requireCollectionContext(
  opts?: { requireGlobalWrite?: boolean },
): Promise<CollectionContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  if (opts?.requireGlobalWrite) {
    const canWrite = await hasAnyPermission(supabase, [
      PERMISSION_KEYS.COLLECTIONS_WRITE,
      PERMISSION_KEYS.COLLECTIONS_MANAGE,
    ]);
    if (!canWrite) return { ok: false, error: "forbidden" };
  }

  const viewer = await loadCollectionViewer(supabase, tenantId, user.id);
  return { ok: true, supabase, tenantId, userId: user.id, viewer };
}

function revalidateCollectionPaths(collectionId: string, projectIds: string[] = []) {
  revalidatePath(Routes.collections.root);
  revalidatePath(Routes.collections.collection(collectionId));
  const seen = new Set<string>();
  for (const projectId of projectIds) {
    if (!projectId || seen.has(projectId)) continue;
    seen.add(projectId);
    revalidatePath(Routes.projects.project(projectId));
  }
}

export async function createCollection(input: {
  name: string;
  description?: string;
  projectIds?: string[];
  everyoneRead?: boolean;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ctx = await requireCollectionContext({ requireGlobalWrite: true });
  if (!ctx.ok) return ctx;

  const result = await createWorkCollection(ctx.supabase, {
    tenantId: ctx.tenantId,
    createdBy: ctx.userId,
    name: input.name,
    description: input.description,
    projectIds: input.projectIds,
  });

  if (!result.ok) return result;

  if (input.everyoneRead) {
    const shareResult = await addCollectionMember(
      ctx.supabase,
      result.collection.id,
      ctx.viewer,
      { granteeType: "everyone", granteeId: null, permission: "read" },
    );
    if (!shareResult.ok) return shareResult;
  }

  revalidateCollectionPaths(result.collection.id, result.collection.projectIds);
  return { ok: true, id: result.collection.id };
}

export async function archiveCollection(id: string): Promise<CollectionActionResult> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const existing = await getWorkCollection(ctx.supabase, id, ctx.viewer);
  const result = await archiveWorkCollection(ctx.supabase, id, ctx.viewer);
  if (!result.ok) return result;

  revalidateCollectionPaths(id, existing?.projectIds ?? []);
  return { ok: true };
}

export async function toggleCollectionFavorite(
  collectionId: string,
): Promise<CollectionActionResult> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const existing = await getWorkCollection(ctx.supabase, collectionId, ctx.viewer);
  if (!existing) return { ok: false, error: "not_found" };

  const { data: fav } = await ctx.supabase
    .from("work_collection_favorites")
    .select("user_id")
    .eq("user_id", ctx.userId)
    .eq("collection_id", collectionId)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();

  if (fav) {
    const { error } = await ctx.supabase
      .from("work_collection_favorites")
      .delete()
      .eq("user_id", ctx.userId)
      .eq("collection_id", collectionId)
      .eq("tenant_id", ctx.tenantId);
    if (error) return { ok: false, error: "update_failed" };
  } else {
    const { error } = await ctx.supabase.from("work_collection_favorites").insert({
      user_id: ctx.userId,
      collection_id: collectionId,
      tenant_id: ctx.tenantId,
    });
    if (error) return { ok: false, error: "update_failed" };
  }

  revalidatePath(Routes.collections.root);
  revalidatePath(Routes.collections.collection(collectionId));
  return { ok: true };
}

export async function addCollectionLink(input: {
  collectionId: string;
  itemType: string;
  itemId: string;
}): Promise<CollectionActionResult> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const existing = await getWorkCollection(ctx.supabase, input.collectionId, ctx.viewer);
  const result = await addCollectionItem(ctx.supabase, input.collectionId, ctx.viewer, {
    itemType: input.itemType,
    itemId: input.itemId,
  });
  if (!result.ok) return result;

  revalidateCollectionPaths(input.collectionId, existing?.projectIds ?? []);
  return { ok: true };
}

/** Verknüpft eine frisch angelegte Aufgabe mit der Sammlung; bei Fehler Rollback (Löschen als Ersteller). */
export async function linkCreatedTaskToCollection(input: {
  collectionId: string;
  taskId: string;
}): Promise<CollectionActionResult> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const existing = await getWorkCollection(ctx.supabase, input.collectionId, ctx.viewer);
  const result = await addCollectionItem(ctx.supabase, input.collectionId, ctx.viewer, {
    itemType: "task",
    itemId: input.taskId,
  });

  if (!result.ok) {
    const { data: taskRow } = await ctx.supabase
      .from("tenant_tasks")
      .select("created_by")
      .eq("id", input.taskId)
      .eq("tenant_id", ctx.tenantId)
      .maybeSingle();

    if (taskRow?.created_by === ctx.userId) {
      await ctx.supabase.from("tenant_tasks").delete().eq("id", input.taskId);
    }
    return result;
  }

  revalidateCollectionPaths(input.collectionId, existing?.projectIds ?? []);
  return { ok: true };
}

export async function removeCollectionLink(input: {
  collectionId: string;
  itemRowId: string;
}): Promise<CollectionActionResult> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const existing = await getWorkCollection(ctx.supabase, input.collectionId, ctx.viewer);
  const result = await removeCollectionItem(ctx.supabase, input.itemRowId, ctx.viewer);
  if (!result.ok) return result;

  revalidateCollectionPaths(input.collectionId, existing?.projectIds ?? []);
  return { ok: true };
}

export async function addCollectionShare(input: {
  collectionId: string;
  granteeType: string;
  granteeId: string | null;
  permission: "read" | "write";
}): Promise<CollectionActionResult> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const existing = await getWorkCollection(ctx.supabase, input.collectionId, ctx.viewer);
  const result = await addCollectionMember(ctx.supabase, input.collectionId, ctx.viewer, {
    granteeType: input.granteeType as CollectionGranteeType,
    granteeId: input.granteeId,
    permission: input.permission,
  });
  if (!result.ok) return result;

  revalidateCollectionPaths(input.collectionId, existing?.projectIds ?? []);
  return { ok: true };
}

export async function removeCollectionShare(input: {
  collectionId: string;
  memberRowId: string;
}): Promise<CollectionActionResult> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const existing = await getWorkCollection(ctx.supabase, input.collectionId, ctx.viewer);
  const result = await removeCollectionMember(ctx.supabase, input.memberRowId, ctx.viewer);
  if (!result.ok) return result;

  revalidateCollectionPaths(input.collectionId, existing?.projectIds ?? []);
  return { ok: true };
}

export async function setCollectionProjectsAction(input: {
  collectionId: string;
  projectIds: string[];
}): Promise<CollectionActionResult> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const existing = await getWorkCollection(ctx.supabase, input.collectionId, ctx.viewer);
  const result = await setCollectionProjects(
    ctx.supabase,
    input.collectionId,
    ctx.viewer,
    input.projectIds,
  );
  if (!result.ok) return result;

  const projectIds = [...(existing?.projectIds ?? []), ...input.projectIds];
  revalidateCollectionPaths(input.collectionId, projectIds);
  return { ok: true };
}

export async function createTaskInCollection(input: {
  collectionId: string;
  title: string;
}): Promise<{ ok: true; taskId: string } | { ok: false; error: string }> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const access = await getWorkCollectionAccess(ctx.supabase, input.collectionId, ctx.viewer);
  if (!access) return { ok: false, error: "not_found" };
  if (!assertCanWrite(access.permission)) return { ok: false, error: "forbidden" };

  const taskResult = await createTenantTask(ctx.supabase, {
    tenantId: ctx.tenantId,
    createdBy: ctx.userId,
    title: input.title,
    linkedEntityType: "work_collection",
    linkedEntityId: input.collectionId,
  });
  if (!taskResult.ok) return { ok: false, error: taskResult.error };

  const itemResult = await addCollectionItem(ctx.supabase, input.collectionId, ctx.viewer, {
    itemType: "task",
    itemId: taskResult.task.id,
  });
  if (!itemResult.ok) {
    await ctx.supabase.from("tenant_tasks").delete().eq("id", taskResult.task.id);
    return itemResult;
  }

  revalidateCollectionPaths(input.collectionId, access.collection.projectIds);
  return { ok: true, taskId: taskResult.task.id };
}

export async function createNoteInCollection(input: {
  collectionId: string;
  title?: string;
}): Promise<{ ok: true; noteId: string } | { ok: false; error: string }> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  if (!(await hasPermission(ctx.supabase, PERMISSION_KEYS.NOTES_WRITE))) {
    return { ok: false, error: "notes_forbidden" };
  }

  const access = await getWorkCollectionAccess(ctx.supabase, input.collectionId, ctx.viewer);
  if (!access) return { ok: false, error: "not_found" };
  if (!assertCanWrite(access.permission)) return { ok: false, error: "forbidden" };

  const noteResult = await createNoteAndLink({
    entityType: "work_collection",
    entityId: input.collectionId,
    title: input.title,
  });
  if (!noteResult.ok) return noteResult;

  const itemResult = await addCollectionItem(ctx.supabase, input.collectionId, ctx.viewer, {
    itemType: "note",
    itemId: noteResult.noteId,
  });
  if (!itemResult.ok) {
    await deleteNote({ noteId: noteResult.noteId });
    return itemResult;
  }

  revalidateCollectionPaths(input.collectionId, access.collection.projectIds);
  return { ok: true, noteId: noteResult.noteId };
}

export async function searchTasksForLink(input: {
  query?: string;
}): Promise<{ ok: true; items: Array<{ id: string; title: string }> } | { ok: false; error: string }> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const q = (input.query ?? "").trim();
  let req = ctx.supabase
    .from("tenant_tasks")
    .select("id, title")
    .eq("tenant_id", ctx.tenantId)
    .order("updated_at", { ascending: false })
    .limit(40);
  if (q.length > 0) req = req.ilike("title", `%${q}%`);

  const { data, error } = await req;
  if (error) return { ok: false, error: "update_failed" };

  return {
    ok: true,
    items: (data ?? []).map((row) => ({
      id: row.id as string,
      title: ((row.title as string) || "").trim(),
    })),
  };
}

export async function searchDocumentsForLink(input: {
  query?: string;
}): Promise<{ ok: true; items: Array<{ id: string; title: string }> } | { ok: false; error: string }> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const q = (input.query ?? "").trim();
  let req = ctx.supabase
    .from("project_documents")
    .select("id, title")
    .eq("tenant_id", ctx.tenantId)
    .order("updated_at", { ascending: false })
    .limit(40);
  if (q.length > 0) req = req.ilike("title", `%${q}%`);

  const { data, error } = await req;
  if (error) return { ok: false, error: "update_failed" };

  return {
    ok: true,
    items: (data ?? []).map((row) => ({
      id: row.id as string,
      title: ((row.title as string) || "").trim(),
    })),
  };
}

export async function searchMailMessagesForLink(input: {
  query?: string;
}): Promise<{ ok: true; items: Array<{ id: string; title: string }> } | { ok: false; error: string }> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const q = (input.query ?? "").trim();
  let req = ctx.supabase
    .schema("mail")
    .from("email_messages")
    .select("id, subject")
    .eq("is_draft", false)
    .order("received_at", { ascending: false })
    .limit(40);
  if (q.length > 0) req = req.ilike("subject", `%${q}%`);

  const { data, error } = await req;
  if (error) return { ok: false, error: "update_failed" };

  return {
    ok: true,
    items: (data ?? []).map((row) => ({
      id: row.id as string,
      title: ((row.subject as string) || "").trim(),
    })),
  };
}

export async function searchCalendarEventsForLink(input: {
  query?: string;
}): Promise<{ ok: true; items: Array<{ id: string; title: string }> } | { ok: false; error: string }> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const q = (input.query ?? "").trim();
  let req = ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .select("id, subject")
    .neq("status", "cancelled")
    .order("starts_at", { ascending: false })
    .limit(40);
  if (q.length > 0) req = req.ilike("subject", `%${q}%`);

  const { data, error } = await req;
  if (error) return { ok: false, error: "update_failed" };

  return {
    ok: true,
    items: (data ?? []).map((row) => ({
      id: row.id as string,
      title: ((row.subject as string) || "").trim(),
    })),
  };
}

export async function addCollectionProject(input: {
  collectionId: string;
  projectId: string;
}): Promise<CollectionActionResult> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const existing = await getWorkCollection(ctx.supabase, input.collectionId, ctx.viewer);
  if (!existing) return { ok: false, error: "not_found" };
  if (existing.projectIds.includes(input.projectId)) {
    return { ok: false, error: "duplicate_item" };
  }

  const projectIds = [...existing.projectIds, input.projectId];
  const result = await setCollectionProjects(
    ctx.supabase,
    input.collectionId,
    ctx.viewer,
    projectIds,
  );
  if (!result.ok) return result;

  revalidateCollectionPaths(input.collectionId, projectIds);
  return { ok: true };
}

export async function searchProjectsForLink(input: {
  query?: string;
}): Promise<{ ok: true; items: Array<{ id: string; title: string }> } | { ok: false; error: string }> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  if (!(await hasPermission(ctx.supabase, "projects.read"))) {
    return { ok: true, items: [] };
  }

  const q = (input.query ?? "").trim();
  let req = ctx.supabase
    .from("projects")
    .select("id, name")
    .eq("tenant_id", ctx.tenantId)
    .order("name")
    .limit(40);
  if (q.length > 0) req = req.ilike("name", `%${q}%`);

  const { data, error } = await req;
  if (error) return { ok: false, error: "update_failed" };

  return {
    ok: true,
    items: (data ?? []).map((row) => ({
      id: row.id as string,
      title: ((row.name as string) || "").trim(),
    })),
  };
}

export async function searchCollectionShareCandidates(input: {
  granteeType: "user" | "role" | "department";
  query?: string;
}): Promise<{ ok: true; items: Array<{ id: string; title: string }> } | { ok: false; error: string }> {
  const ctx = await requireCollectionContext();
  if (!ctx.ok) return ctx;

  const q = (input.query ?? "").trim();

  if (input.granteeType === "user") {
    let req = ctx.supabase
      .from("profiles")
      .select("id, display_name, email")
      .eq("tenant_id", ctx.tenantId)
      .order("display_name")
      .limit(40);
    if (q.length > 0) req = req.ilike("display_name", `%${q}%`);
    const { data, error } = await req;
    if (error) return { ok: false, error: "update_failed" };
    return {
      ok: true,
      items: (data ?? []).map((row) => ({
        id: row.id as string,
        title: ((row.display_name as string | null)?.trim() ||
          (row.email as string | null) ||
          (row.id as string)) as string,
      })),
    };
  }

  if (input.granteeType === "role") {
    let req = ctx.supabase
      .from("roles")
      .select("id, name")
      .eq("tenant_id", ctx.tenantId)
      .order("name")
      .limit(40);
    if (q.length > 0) req = req.ilike("name", `%${q}%`);
    const { data, error } = await req;
    if (error) return { ok: false, error: "update_failed" };
    return {
      ok: true,
      items: (data ?? []).map((row) => ({
        id: row.id as string,
        title: ((row.name as string) || "").trim(),
      })),
    };
  }

  let req = ctx.supabase
    .from("hr_core_departments")
    .select("id, name")
    .order("name")
    .limit(40);
  if (q.length > 0) req = req.ilike("name", `%${q}%`);
  const { data, error } = await req;
  if (error) return { ok: false, error: "update_failed" };
  return {
    ok: true,
    items: (data ?? []).map((row) => ({
      id: row.id as string,
      title: ((row.name as string) || "").trim(),
    })),
  };
}

