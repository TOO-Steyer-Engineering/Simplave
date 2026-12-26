import type { SupabaseClient } from "@supabase/supabase-js";
import { getWorkCollectionAccess } from "@/lib/work-collections/collection-service";
import type { WorkCollectionListRow } from "@/lib/work-collections/collection-service";
import {
  collectionFileHref,
  collectionFileLabel,
  decodeCollectionFileItemId,
} from "@/lib/work-collections/file-item-id";
import type { HubItem } from "@/lib/work-collections/hub-grouping";
import { loadNativeProjectDocs } from "@/lib/work-collections/project-work-hub";
import type {
  CollectionGranteeType,
  CollectionPermission,
  CollectionViewer,
  WorkCollectionItemType,
} from "@/lib/work-collections/types";
import { Routes } from "@/lib/routes";

export type CollectionHubProject = {
  id: string;
  name: string;
  href: string;
};

export type CollectionHubPageData = {
  collection: WorkCollectionListRow;
  permission: CollectionPermission;
  items: HubItem[];
  projects: CollectionHubProject[];
  members: CollectionMemberDisplay[];
};

export type CollectionMemberDisplay = {
  memberRowId: string;
  granteeType: CollectionGranteeType;
  granteeId: string | null;
  permission: "read" | "write";
  label: string;
  isOwner: boolean;
};

export type CollectionHubLoadResult =
  | { ok: true; data: CollectionHubPageData }
  | { ok: false; error: "not_found" | "items_load_failed" };

type WorkCollectionItemRow = {
  id: string;
  item_type: string;
  item_id: string;
};

export function hrefForItem(itemType: WorkCollectionItemType, itemId: string): string {
  switch (itemType) {
    case "note":
      return Routes.notes.note(itemId);
    case "note_folder":
      return Routes.notes.folder(itemId);
    case "task":
      return Routes.tasks.task(itemId);
    case "project_document":
      return Routes.documentsPlatform.document(itemId);
    case "file": {
      const ref = decodeCollectionFileItemId(itemId);
      return ref ? collectionFileHref(ref) : Routes.files.root;
    }
    case "mail_message":
      return `${Routes.mail.root}?message=${encodeURIComponent(itemId)}`;
    case "calendar_event":
      return Routes.mail.event(itemId);
    case "file_folder":
      return "#";
    default:
      return "#";
  }
}

function isHubItemType(value: string): value is WorkCollectionItemType {
  return (
    value === "note" ||
    value === "note_folder" ||
    value === "task" ||
    value === "project_document" ||
    value === "file_folder" ||
    value === "file" ||
    value === "mail_message" ||
    value === "calendar_event"
  );
}

function labelFromMap(map: Map<string, string>, id: string): string {
  const label = map.get(id);
  return typeof label === "string" && label.trim().length > 0 ? label.trim() : "?";
}

export async function loadHubItems(
  supabase: SupabaseClient,
  collectionId: string,
): Promise<{ ok: true; items: HubItem[] } | { ok: false }> {
  const { data, error } = await supabase
    .from("work_collection_items")
    .select("id, item_type, item_id")
    .eq("collection_id", collectionId)
    .order("sort_order", { ascending: true })
    .order("added_at", { ascending: true });

  if (error || !data) return { ok: false };

  const rows = (data as WorkCollectionItemRow[]).filter((row) => isHubItemType(row.item_type));
  if (rows.length === 0) return { ok: true, items: [] };

  const noteIds: string[] = [];
  const folderIds: string[] = [];
  const taskIds: string[] = [];
  const documentIds: string[] = [];
  const mailIds: string[] = [];
  const eventIds: string[] = [];

  for (const row of rows) {
    switch (row.item_type) {
      case "note":
        noteIds.push(row.item_id);
        break;
      case "note_folder":
        folderIds.push(row.item_id);
        break;
      case "task":
        taskIds.push(row.item_id);
        break;
      case "project_document":
        documentIds.push(row.item_id);
        break;
      case "mail_message":
        mailIds.push(row.item_id);
        break;
      case "calendar_event":
        eventIds.push(row.item_id);
        break;
      default:
        break;
    }
  }

  const noteLabels = new Map<string, string>();
  const folderLabels = new Map<string, string>();
  const taskLabels = new Map<string, string>();
  const documentLabels = new Map<string, string>();
  const mailLabels = new Map<string, string>();
  const eventLabels = new Map<string, string>();

  const fetches: Array<PromiseLike<void>> = [];

  if (noteIds.length > 0) {
    fetches.push(
      supabase
        .schema("notes")
        .from("notes")
        .select("id, title")
        .in("id", noteIds)
        .then(({ data: noteRows }) => {
          for (const row of noteRows ?? []) {
            if (typeof row.id === "string") {
              noteLabels.set(row.id, typeof row.title === "string" ? row.title : "");
            }
          }
        }),
    );
  }

  if (folderIds.length > 0) {
    fetches.push(
      supabase
        .schema("notes")
        .from("folders")
        .select("id, name")
        .in("id", folderIds)
        .then(({ data: folderRows }) => {
          for (const row of folderRows ?? []) {
            if (typeof row.id === "string") {
              folderLabels.set(row.id, typeof row.name === "string" ? row.name : "");
            }
          }
        }),
    );
  }

  if (taskIds.length > 0) {
    fetches.push(
      supabase
        .from("tenant_tasks")
        .select("id, title")
        .in("id", taskIds)
        .then(({ data: taskRows }) => {
          for (const row of taskRows ?? []) {
            if (typeof row.id === "string") {
              taskLabels.set(row.id, typeof row.title === "string" ? row.title : "");
            }
          }
        }),
    );
  }

  if (documentIds.length > 0) {
    fetches.push(
      supabase
        .from("project_documents")
        .select("id, title")
        .in("id", documentIds)
        .then(({ data: documentRows }) => {
          for (const row of documentRows ?? []) {
            if (typeof row.id === "string") {
              documentLabels.set(row.id, typeof row.title === "string" ? row.title : "");
            }
          }
        }),
    );
  }

  if (mailIds.length > 0) {
    fetches.push(
      supabase
        .schema("mail")
        .from("email_messages")
        .select("id, subject")
        .in("id", mailIds)
        .then(({ data: mailRows }) => {
          for (const row of mailRows ?? []) {
            if (typeof row.id === "string") {
              mailLabels.set(row.id, typeof row.subject === "string" ? row.subject : "");
            }
          }
        }),
    );
  }

  if (eventIds.length > 0) {
    fetches.push(
      supabase
        .schema("mail")
        .from("calendar_events")
        .select("id, subject")
        .in("id", eventIds)
        .then(({ data: eventRows }) => {
          for (const row of eventRows ?? []) {
            if (typeof row.id === "string") {
              eventLabels.set(row.id, typeof row.subject === "string" ? row.subject : "");
            }
          }
        }),
    );
  }

  await Promise.all(fetches);

  return {
    ok: true,
    items: rows.map((row) => {
      const itemType = row.item_type as WorkCollectionItemType;
      let label = "?";
      switch (itemType) {
        case "note":
          label = labelFromMap(noteLabels, row.item_id);
          break;
        case "note_folder":
          label = labelFromMap(folderLabels, row.item_id);
          break;
        case "task":
          label = labelFromMap(taskLabels, row.item_id);
          break;
        case "project_document":
          label = labelFromMap(documentLabels, row.item_id);
          break;
        case "file": {
          const ref = decodeCollectionFileItemId(row.item_id);
          label = ref ? collectionFileLabel(ref.path) : "?";
          break;
        }
        case "mail_message":
          label = labelFromMap(mailLabels, row.item_id);
          break;
        case "calendar_event":
          label = labelFromMap(eventLabels, row.item_id);
          break;
        default:
          break;
      }

      return {
        id: row.id,
        itemType,
        itemId: row.item_id,
        label,
        href: hrefForItem(itemType, row.item_id),
      };
    }),
  };
}

export async function loadHubProjects(
  supabase: SupabaseClient,
  projectIds: string[],
): Promise<CollectionHubProject[]> {
  if (projectIds.length === 0) return [];

  const { data } = await supabase.from("projects").select("id, name").in("id", projectIds);
  const nameById = new Map<string, string>();
  for (const row of data ?? []) {
    if (typeof row.id === "string") {
      nameById.set(row.id, typeof row.name === "string" ? row.name : "");
    }
  }

  return projectIds.map((id) => ({
    id,
    name: labelFromMap(nameById, id),
    href: Routes.projects.project(id),
  }));
}

type WorkCollectionMemberRow = {
  id: string;
  grantee_type: string;
  grantee_id: string | null;
  permission: string;
};

export async function loadCollectionMembers(
  supabase: SupabaseClient,
  collectionId: string,
  createdBy: string,
): Promise<CollectionMemberDisplay[]> {
  const { data, error } = await supabase
    .from("work_collection_members")
    .select("id, grantee_type, grantee_id, permission")
    .eq("collection_id", collectionId);

  if (error || !data) return [];

  const rows = data as WorkCollectionMemberRow[];
  const userIds = rows
    .filter((row) => row.grantee_type === "user" && row.grantee_id)
    .map((row) => row.grantee_id as string);
  const roleIds = rows
    .filter((row) => row.grantee_type === "role" && row.grantee_id)
    .map((row) => row.grantee_id as string);
  const departmentIds = rows
    .filter((row) => row.grantee_type === "department" && row.grantee_id)
    .map((row) => row.grantee_id as string);

  const userLabels = new Map<string, string>();
  const roleLabels = new Map<string, string>();
  const departmentLabels = new Map<string, string>();

  const fetches: Array<PromiseLike<void>> = [];

  if (userIds.length > 0) {
    fetches.push(
      supabase
        .from("profiles")
        .select("id, display_name, email")
        .in("id", userIds)
        .then(({ data: profileRows }) => {
          for (const row of profileRows ?? []) {
            if (typeof row.id !== "string") continue;
            const displayName =
              typeof row.display_name === "string" ? row.display_name.trim() : "";
            const email = typeof row.email === "string" ? row.email.trim() : "";
            userLabels.set(row.id, displayName || email || row.id);
          }
        }),
    );
  }

  if (roleIds.length > 0) {
    fetches.push(
      supabase
        .from("roles")
        .select("id, name")
        .in("id", roleIds)
        .then(({ data: roleRows }) => {
          for (const row of roleRows ?? []) {
            if (typeof row.id === "string") {
              roleLabels.set(row.id, typeof row.name === "string" ? row.name : row.id);
            }
          }
        }),
    );
  }

  if (departmentIds.length > 0) {
    fetches.push(
      supabase
        .from("hr_core_departments")
        .select("id, name")
        .in("id", departmentIds)
        .then(({ data: departmentRows }) => {
          for (const row of departmentRows ?? []) {
            if (typeof row.id === "string") {
              departmentLabels.set(row.id, typeof row.name === "string" ? row.name : row.id);
            }
          }
        }),
    );
  }

  await Promise.all(fetches);

  return rows.map((row) => {
    const granteeType = row.grantee_type as CollectionGranteeType;
    let label = "?";
    switch (granteeType) {
      case "everyone":
        label = "everyone";
        break;
      case "user":
        label = row.grantee_id ? labelFromMap(userLabels, row.grantee_id) : "?";
        break;
      case "role":
        label = row.grantee_id ? labelFromMap(roleLabels, row.grantee_id) : "?";
        break;
      case "department":
        label = row.grantee_id ? labelFromMap(departmentLabels, row.grantee_id) : "?";
        break;
      default:
        break;
    }

    const isOwner = granteeType === "user" && row.grantee_id === createdBy;

    return {
      memberRowId: row.id,
      granteeType,
      granteeId: typeof row.grantee_id === "string" ? row.grantee_id : null,
      permission: row.permission as "read" | "write",
      label,
      isOwner,
    };
  });
}

async function loadBoundProjectDocItems(
  supabase: SupabaseClient,
  projectIds: string[],
  linkedDocumentIds: Set<string>,
): Promise<HubItem[]> {
  if (projectIds.length === 0) return [];

  const items: HubItem[] = [];
  for (const projectId of projectIds) {
    const docs = await loadNativeProjectDocs(supabase, projectId);
    for (const doc of docs) {
      if (linkedDocumentIds.has(doc.itemId)) continue;
      items.push({
        ...doc,
        id: `bound-doc-${doc.itemId}`,
      });
    }
  }
  return items;
}

export async function loadCollectionHubContext(
  supabase: SupabaseClient,
  collectionId: string,
  viewer: CollectionViewer,
): Promise<CollectionHubLoadResult> {
  const access = await getWorkCollectionAccess(supabase, collectionId, viewer);
  if (!access) return { ok: false, error: "not_found" };

  const itemsResult = await loadHubItems(supabase, collectionId);
  if (!itemsResult.ok) return { ok: false, error: "items_load_failed" };

  const linkedDocumentIds = new Set(
    itemsResult.items
      .filter((item) => item.itemType === "project_document")
      .map((item) => item.itemId),
  );
  const boundProjectDocs = await loadBoundProjectDocItems(
    supabase,
    access.collection.projectIds,
    linkedDocumentIds,
  );
  const items = [...itemsResult.items, ...boundProjectDocs];

  const [projects, members] = await Promise.all([
    loadHubProjects(supabase, access.collection.projectIds),
    loadCollectionMembers(supabase, collectionId, access.collection.createdBy),
  ]);

  return {
    ok: true,
    data: {
      collection: access.collection,
      permission: access.permission,
      items,
      projects,
      members,
    },
  };
}
