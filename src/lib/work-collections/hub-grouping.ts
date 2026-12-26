import type { WorkCollectionItemType } from "@/lib/work-collections/types";
import { STAGE1_ITEM_TYPES } from "@/lib/work-collections/types";
import type { CollectionPermission } from "@/lib/work-collections/types";

export type HubItem = {
  id: string;
  itemType: WorkCollectionItemType;
  itemId: string;
  label: string;
  href: string;
};

export type HubSectionId = "notes" | "tasks" | "files" | "projects" | "mail" | "events";

export function isStage1ItemType(
  value: string,
): value is (typeof STAGE1_ITEM_TYPES)[number] {
  return (STAGE1_ITEM_TYPES as readonly string[]).includes(value);
}

export function groupHubItems(
  items: HubItem[],
): Record<HubSectionId, HubItem[]> {
  const grouped: Record<HubSectionId, HubItem[]> = {
    notes: [],
    tasks: [],
    files: [],
    projects: [],
    mail: [],
    events: [],
  };

  for (const item of items) {
    switch (item.itemType) {
      case "note":
      case "note_folder":
        grouped.notes.push(item);
        break;
      case "task":
        grouped.tasks.push(item);
        break;
      case "project_document":
      case "file":
        grouped.files.push(item);
        break;
      case "mail_message":
        grouped.mail.push(item);
        break;
      case "calendar_event":
        grouped.events.push(item);
        break;
      case "file_folder":
        break;
    }
  }

  return grouped;
}

export function canMutateHub(permission: CollectionPermission): boolean {
  return permission === "write";
}
