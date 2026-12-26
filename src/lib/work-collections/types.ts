export type CollectionPermission = "none" | "read" | "write";

export type CollectionGranteeType = "user" | "role" | "department" | "everyone";

export type WorkCollectionItemType =
  | "note"
  | "note_folder"
  | "task"
  | "project_document"
  | "file_folder"
  | "file"
  | "mail_message"
  | "calendar_event";

export const STAGE1_ITEM_TYPES = [
  "note",
  "note_folder",
  "task",
  "project_document",
  "file",
  "mail_message",
  "calendar_event",
] as const;

export type CollectionViewer = {
  userId: string;
  roleIds: string[];
  departmentId: string | null;
  canManageCollections: boolean;
};

export type CollectionMemberRule = {
  granteeType: CollectionGranteeType;
  granteeId: string | null;
  permission: "read" | "write";
};
