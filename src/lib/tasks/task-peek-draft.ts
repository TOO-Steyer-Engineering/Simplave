import type {
  TenantTaskLinkType,
  TenantTaskPriority,
  TenantTaskStatus,
} from "./tenant-tasks-types";

export type TaskPeekDraft = {
  title: string;
  description: string;
  status?: TenantTaskStatus;
  priority: TenantTaskPriority;
  startDate: string;
  dueDate: string;
  assigneeUserId: string;
  linkedEntityType: TenantTaskLinkType | "";
  linkedEntityId: string | null;
  linkedEntityLabel: string | null;
};

export function emptyTaskPeekDraft(
  defaults?: Partial<
    Pick<
      TaskPeekDraft,
      "status" | "linkedEntityType" | "linkedEntityId" | "linkedEntityLabel"
    >
  >,
): TaskPeekDraft {
  return {
    title: "",
    description: "",
    status: defaults?.status,
    priority: "normal",
    startDate: "",
    dueDate: "",
    assigneeUserId: "",
    linkedEntityType: defaults?.linkedEntityType ?? "",
    linkedEntityId: defaults?.linkedEntityId ?? null,
    linkedEntityLabel: defaults?.linkedEntityLabel ?? null,
  };
}

export function titleCommitCreatesTask(title: string): boolean {
  return title.trim().length > 0;
}

export function draftToCreateInput(draft: TaskPeekDraft) {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    priority: draft.priority,
    startDate: draft.startDate || null,
    dueDate: draft.dueDate || null,
    assigneeUserId: draft.assigneeUserId.trim() || null,
    linkedEntityType: draft.linkedEntityType || null,
    linkedEntityId: draft.linkedEntityId,
    linkedEntityLabel: draft.linkedEntityLabel,
    status: draft.status,
  };
}
