import type { SupabaseClient } from "@supabase/supabase-js";
import {
  groupLinkedNotesForEntity,
  type EntityLinkedFolder,
  type EntityLinkedNote,
} from "@/lib/notes/entity-link-grouping";
import { Routes } from "@/lib/routes";
import { listTenantTasks } from "@/lib/tasks/tenant-tasks-service";
import { listWorkCollections } from "@/lib/work-collections/collection-service";
import { groupHubItems, type HubItem } from "@/lib/work-collections/hub-grouping";
import { hrefForItem } from "@/lib/work-collections/load-hub";
import type { CollectionViewer } from "@/lib/work-collections/types";

export type ProjectHubCollectionLink = {
  id: string;
  name: string;
  href: string;
};

export type MergeProjectHubInput = {
  nativeNotes: HubItem[];
  nativeTasks: HubItem[];
  nativeDocs: HubItem[];
  collections: ProjectHubCollectionLink[];
};

export function mapLinkedNotesToHubItems(
  folders: EntityLinkedFolder[],
  einzelnotizen: EntityLinkedNote[],
): HubItem[] {
  const folderItems: HubItem[] = folders.map((folder) => ({
    id: `folder-${folder.id}`,
    itemType: "note_folder",
    itemId: folder.id,
    label: folder.name.trim() || "?",
    href: hrefForItem("note_folder", folder.id),
  }));
  const noteItems: HubItem[] = einzelnotizen.map((note) => ({
    id: `note-${note.id}`,
    itemType: "note",
    itemId: note.id,
    label: note.title.trim() || "?",
    href: hrefForItem("note", note.id),
  }));
  return [...folderItems, ...noteItems];
}

export function mapTasksToHubItems(
  tasks: Array<{ id: string; title: string }>,
): HubItem[] {
  return tasks.map((task) => ({
    id: `task-${task.id}`,
    itemType: "task",
    itemId: task.id,
    label: task.title.trim() || "?",
    href: hrefForItem("task", task.id),
  }));
}

export function mapDocsToHubItems(
  docs: Array<{ id: string; title: string | null }>,
): HubItem[] {
  return docs.map((doc) => ({
    id: `doc-${doc.id}`,
    itemType: "project_document",
    itemId: doc.id,
    label: (doc.title ?? "").trim() || "?",
    href: hrefForItem("project_document", doc.id),
  }));
}

export function mergeProjectHub(input: MergeProjectHubInput) {
  const flatItems = [...input.nativeNotes, ...input.nativeTasks, ...input.nativeDocs];
  return {
    flatItems,
    items: groupHubItems(flatItems),
    collections: input.collections,
  };
}

export async function loadNativeProjectNotes(
  supabase: SupabaseClient,
  projectId: string,
): Promise<HubItem[]> {
  const [{ data: folderLinks }, { data: noteLinks }] = await Promise.all([
    supabase
      .schema("notes")
      .from("folder_links")
      .select("folder_id")
      .eq("entity_type", "project")
      .eq("entity_id", projectId),
    supabase
      .schema("notes")
      .from("note_links")
      .select("note_id")
      .eq("entity_type", "project")
      .eq("entity_id", projectId),
  ]);

  const folderIds = Array.from(
    new Set((folderLinks ?? []).map((row) => row.folder_id as string)),
  );
  const noteIds = Array.from(new Set((noteLinks ?? []).map((row) => row.note_id as string)));

  const folders: EntityLinkedFolder[] = [];
  if (folderIds.length > 0) {
    const { data } = await supabase
      .schema("notes")
      .from("folders")
      .select("id, name")
      .in("id", folderIds)
      .is("deleted_at", null);
    for (const row of data ?? []) {
      folders.push({
        id: row.id as string,
        name: ((row.name as string) || "").trim(),
      });
    }
  }

  const notes: EntityLinkedNote[] = [];
  if (noteIds.length > 0) {
    const { data } = await supabase
      .schema("notes")
      .from("notes")
      .select("id, title, folder_id")
      .in("id", noteIds)
      .is("deleted_at", null);
    for (const row of data ?? []) {
      notes.push({
        id: row.id as string,
        title: ((row.title as string) || "").trim(),
        folderId: row.folder_id as string,
      });
    }
  }

  const grouped = groupLinkedNotesForEntity(folders, notes);
  return mapLinkedNotesToHubItems(grouped.folders, grouped.einzelnotizen);
}

export async function loadNativeProjectTasks(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
): Promise<HubItem[]> {
  const tasks = await listTenantTasks(supabase, tenantId, {
    linkedEntityType: "project",
    linkedEntityId: projectId,
    limit: 200,
  });
  return mapTasksToHubItems(tasks);
}

export async function loadNativeProjectDocs(
  supabase: SupabaseClient,
  projectId: string,
): Promise<HubItem[]> {
  const { data } = await supabase
    .from("project_documents")
    .select("id, title")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  return mapDocsToHubItems((data ?? []) as Array<{ id: string; title: string | null }>);
}

export async function loadProjectHubCollections(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
  viewer: CollectionViewer,
  canReadCollections: boolean,
): Promise<ProjectHubCollectionLink[]> {
  if (!canReadCollections) return [];

  const collections = await listWorkCollections(supabase, tenantId, viewer);
  return collections
    .filter((row) => row.projectIds.includes(projectId))
    .map((row) => ({
      id: row.id,
      name: row.name,
      href: Routes.collections.collection(row.id),
    }));
}

export type ProjectWorkHubContext = {
  projectName: string;
  flatItems: HubItem[];
  collections: ProjectHubCollectionLink[];
};

export async function loadProjectWorkHubContext(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
  viewer: CollectionViewer,
  opts: { canReadCollections: boolean },
): Promise<ProjectWorkHubContext | null> {
  const { data: project } = await supabase
    .from("projects")
    .select("name")
    .eq("id", projectId)
    .maybeSingle();

  if (!project) return null;

  const [nativeNotes, nativeTasks, nativeDocs, collections] = await Promise.all([
    loadNativeProjectNotes(supabase, projectId),
    loadNativeProjectTasks(supabase, tenantId, projectId),
    loadNativeProjectDocs(supabase, projectId),
    loadProjectHubCollections(
      supabase,
      tenantId,
      projectId,
      viewer,
      opts.canReadCollections,
    ),
  ]);

  const merged = mergeProjectHub({
    nativeNotes,
    nativeTasks,
    nativeDocs,
    collections,
  });

  return {
    projectName: typeof project.name === "string" ? project.name : projectId,
    flatItems: merged.flatItems,
    collections: merged.collections,
  };
}
