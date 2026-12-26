import type { TenantTaskLinkType } from "./tenant-task-links";
import { isActiveCatalogStatus, type TenantTaskStatusCatalogRow } from "./tenant-task-status-catalog";

/** Alle Aufgabenstatus — Reihenfolge = Kanban-Spalten und Formular-Dropdown. */
export const TENANT_TASK_STATUSES = [
  "open",
  "in_progress",
  "question",
  "waiting",
  "deferred",
  "done",
  "cancelled",
] as const;

export type TenantTaskStatus = string;
export type TenantTaskPriority = "low" | "normal" | "high";

/** Status, die als „noch zu erledigen" zählen — Zähler, Überfällig-Logik, Widgets. */
export const ACTIVE_TENANT_TASK_STATUSES = [
  "open",
  "in_progress",
  "question",
  "waiting",
  "deferred",
] as const satisfies readonly TenantTaskStatus[];

export function isTenantTaskStatus(value: string): value is TenantTaskStatus {
  return (TENANT_TASK_STATUSES as readonly string[]).includes(value);
}

/** Aufgabe ist weder erledigt noch storniert. */
export function isActiveTenantTaskStatus(
  status: string,
  catalog?: readonly TenantTaskStatusCatalogRow[],
): boolean {
  if (catalog) return isActiveCatalogStatus(status, catalog);
  return (ACTIVE_TENANT_TASK_STATUSES as readonly string[]).includes(status);
}

export type { TenantTaskLinkType };

export type TenantTaskRow = {
  id: string;
  tenant_id: string;
  title: string;
  description: string | null;
  status: TenantTaskStatus;
  priority: TenantTaskPriority;
  start_date: string | null;
  due_date: string | null;
  created_by: string;
  assignee_user_id: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  linked_entity_type: TenantTaskLinkType | null;
  linked_entity_id: string | null;
  linked_entity_label: string | null;
  tags: string[] | null;
};

export type TenantTask = {
  id: string;
  title: string;
  description: string | null;
  status: TenantTaskStatus;
  priority: TenantTaskPriority;
  startDate: string | null;
  dueDate: string | null;
  createdBy: string;
  assigneeUserId: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  linkedEntityType: TenantTaskLinkType | null;
  linkedEntityId: string | null;
  linkedEntityLabel: string | null;
  tags: string[];
};

export type TenantTaskAssigneeOption = {
  userId: string;
  displayName: string;
  /** Manager/Führungsrolle — für gruppierte Auswahl in Settings-Reihenfolge. */
  tier?: "manager" | "member";
};

export type TenantTaskLinkOption = {
  type: TenantTaskLinkType;
  id: string;
  label: string;
};

export type TenantTaskFormInitial = {
  id: string;
  title: string;
  description: string | null;
  status: TenantTaskStatus;
  priority: TenantTaskPriority;
  startDate: string | null;
  dueDate: string | null;
  assigneeUserId: string | null;
  linkedEntityType: TenantTaskLinkType | "";
  linkedEntityId: string | null;
  linkedEntityLabel: string | null;
  createdBy: string;
  tags: string[];
};

export function mapTenantTaskRow(row: TenantTaskRow): TenantTask {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    startDate: row.start_date,
    dueDate: row.due_date,
    createdBy: row.created_by,
    assigneeUserId: row.assignee_user_id,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    linkedEntityType: row.linked_entity_type,
    linkedEntityId: row.linked_entity_id,
    linkedEntityLabel: row.linked_entity_label,
    tags: row.tags ?? [],
  };
}

export function mapTenantTaskToFormInitial(task: TenantTask): TenantTaskFormInitial {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    startDate: task.startDate,
    dueDate: task.dueDate,
    assigneeUserId: task.assigneeUserId,
    linkedEntityType: task.linkedEntityType ?? "",
    linkedEntityId: task.linkedEntityId,
    linkedEntityLabel: task.linkedEntityLabel,
    createdBy: task.createdBy,
    tags: task.tags,
  };
}

export function shortTaskId(id: string): string {
  return id.replace(/-/g, "").slice(0, 8).toUpperCase();
}
