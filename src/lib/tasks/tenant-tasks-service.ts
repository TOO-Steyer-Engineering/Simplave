import type { SupabaseClient } from "@supabase/supabase-js";
import { isOpaqueUserIdLabel } from "./assignee-display";
import { collectDistinctTaskTags, normalizeTaskTags } from "./tenant-task-tags";
import { isTextOnlyTaskLinkType } from "./tenant-task-links";
import { TASKS_MANAGER_ASSIGN_ROLE_CODES } from "./tenant-tasks-assignment-policy";
import { listTenantTasksPage } from "./list-tenant-tasks-page";
import { activeStatusKeys, defaultCreateStatus } from "./tenant-task-status-catalog";
import {
  completedAtForStatus,
  ensureAndLoadTenantTaskStatuses,
} from "./tenant-task-statuses-service";
import {
  mapTenantTaskRow,
  type TenantTask,
  type TenantTaskAssigneeOption,
  type TenantTaskLinkOption,
  type TenantTaskLinkType,
  type TenantTaskPriority,
  type TenantTaskRow,
  type TenantTaskStatus,
} from "./tenant-tasks-types";

export type ListTenantTasksOptions = {
  status?: TenantTaskStatus | "open_and_overdue";
  assigneeUserId?: string;
  createdBy?: string;
  involvingUserId?: string;
  /** Nur Aufgaben mit diesem Bezug — z. B. alle Aufgaben eines Projekts. */
  linkedEntityType?: TenantTaskLinkType;
  linkedEntityId?: string;
  /** Sammlungs-Hub: nur Aufgaben aus work_collection_items (item_type = task). */
  collectionId?: string;
  limit?: number;
};

export async function listTenantTasks(
  supabase: SupabaseClient,
  tenantId: string,
  options: ListTenantTasksOptions = {},
): Promise<TenantTask[]> {
  const page = await listTenantTasksPage(supabase, tenantId, {
    ...options,
    limit: options.limit ?? 50,
  });
  return page.tasks;
}

export async function getTenantTaskById(
  supabase: SupabaseClient,
  tenantId: string,
  taskId: string,
): Promise<TenantTask | null> {
  const { data, error } = await supabase
    .from("tenant_tasks")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("id", taskId)
    .maybeSingle();
  if (error || !data) return null;
  return mapTenantTaskRow(data as TenantTaskRow);
}

export async function countOpenTenantTasksForUser(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
): Promise<number> {
  const catalog = await ensureAndLoadTenantTaskStatuses(supabase, tenantId);
  const { count, error } = await supabase
    .from("tenant_tasks")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .in("status", activeStatusKeys(catalog))
    .or(`created_by.eq.${userId},assignee_user_id.eq.${userId}`);
  return error ? 0 : count ?? 0;
}

export async function listTenantTaskAssigneeOptions(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<TenantTaskAssigneeOption[]> {
  // Mandanten-Mitglieder über user_roles (nicht profiles.tenant_id — Multi-Tenant-Default vs. aktiv).
  const { data: memberships } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId);

  const userIds = [...new Set((memberships ?? []).map((m) => (m as { user_id: string }).user_id))];
  if (userIds.length === 0) return [];

  const [{ data: profiles }, { data: employees }, { data: roleRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, display_name, email")
      .in("id", userIds),
    supabase
      .from("hr_core_employees")
      .select("user_id, first_name, last_name, employee_number")
      .eq("tenant_id", tenantId)
      .in("user_id", userIds)
      .not("user_id", "is", null),
    supabase
      .from("user_roles")
      .select("user_id, roles(name)")
      .eq("tenant_id", tenantId)
      .in("user_id", userIds),
  ]);

  const managerRoleSet = new Set<string>(TASKS_MANAGER_ASSIGN_ROLE_CODES);
  const managerUserIds = new Set<string>();
  for (const raw of roleRows ?? []) {
    const row = raw as { user_id: string; roles: { name: string } | { name: string }[] | null };
    const roles = row.roles;
    const names: string[] = [];
    if (roles && Array.isArray(roles)) {
      for (const r of roles) names.push(r.name);
    } else if (roles && typeof roles === "object" && "name" in roles) {
      names.push(roles.name);
    }
    if (names.some((n) => managerRoleSet.has(n))) {
      managerUserIds.add(row.user_id);
    }
  }

  const profileMap = new Map<string, { display_name: string | null; email: string | null }>();
  for (const p of profiles ?? []) {
    const row = p as {
      id: string;
      display_name: string | null;
      email: string | null;
    };
    profileMap.set(row.id, row);
  }

  const employeeNameByUserId = new Map<string, string>();
  for (const emp of employees ?? []) {
    const row = emp as {
      user_id: string | null;
      first_name: string | null;
      last_name: string | null;
      employee_number: string | null;
    };
    if (!row.user_id) continue;
    const hrName = `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim();
    if (hrName) employeeNameByUserId.set(row.user_id, hrName);
    else if (row.employee_number) employeeNameByUserId.set(row.user_id, row.employee_number);
  }

  const out: TenantTaskAssigneeOption[] = [];
  for (const userId of userIds) {
    const prof = profileMap.get(userId);
    const hrName = employeeNameByUserId.get(userId);
    const profName = prof?.display_name?.trim() ?? "";
    const raw = hrName || profName || prof?.email || "";
    const label = raw && !isOpaqueUserIdLabel(raw, userId) ? raw : "";
    const tier = managerUserIds.has(userId) ? "manager" : "member";
    out.push({ userId, displayName: label, tier });
  }

  out.sort((a, b) => {
    const tierOrder = (t: TenantTaskAssigneeOption["tier"]) => (t === "manager" ? 0 : 1);
    const td = tierOrder(a.tier) - tierOrder(b.tier);
    if (td !== 0) return td;
    return a.displayName.localeCompare(b.displayName, "de");
  });
  return out;
}

export async function listTenantTaskLinkOptions(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<TenantTaskLinkOption[]> {
  const out: TenantTaskLinkOption[] = [];

  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, code")
    .eq("tenant_id", tenantId)
    .order("name")
    .limit(200);
  for (const p of projects ?? []) {
    const row = p as { id: string; name: string; code: string | null };
    const label = row.code ? `${row.code} · ${row.name}` : row.name;
    out.push({ type: "project", id: row.id, label });
  }

  const { data: customers } = await supabase
    .schema("finance")
    .from("customers")
    .select("id, name, customer_number")
    .eq("tenant_id", tenantId)
    .order("name")
    .limit(200);
  for (const c of customers ?? []) {
    const row = c as { id: string; name: string; customer_number: string | null };
    const label = row.customer_number ? `${row.customer_number} · ${row.name}` : row.name;
    out.push({ type: "finance_customer", id: row.id, label });
  }

  const { data: offers } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, offer_number")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(100);
  for (const o of offers ?? []) {
    const row = o as { id: string; offer_number: string };
    out.push({ type: "finance_offer", id: row.id, label: row.offer_number });
  }

  const { data: orders } = await supabase
    .schema("finance")
    .from("orders")
    .select("id, order_number")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(100);
  for (const o of orders ?? []) {
    const row = o as { id: string; order_number: string };
    out.push({ type: "finance_order", id: row.id, label: row.order_number });
  }

  const { data: invoices } = await supabase
    .schema("finance")
    .from("invoices")
    .select("id, invoice_number")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(100);
  for (const inv of invoices ?? []) {
    const row = inv as { id: string; invoice_number: string };
    out.push({ type: "finance_invoice", id: row.id, label: row.invoice_number });
  }

  const { data: vendors } = await supabase
    .schema("finance")
    .from("vendors")
    .select("id, name, vendor_number")
    .eq("tenant_id", tenantId)
    .order("name")
    .limit(200);
  for (const v of vendors ?? []) {
    const row = v as { id: string; name: string; vendor_number: string | null };
    const label = row.vendor_number ? `${row.vendor_number} · ${row.name}` : row.name;
    out.push({ type: "finance_vendor", id: row.id, label });
  }

  const { data: hrEmployees } = await supabase
    .from("hr_core_employees")
    .select("id, first_name, last_name, employee_number")
    .eq("tenant_id", tenantId)
    .order("last_name")
    .limit(200);
  for (const e of hrEmployees ?? []) {
    const row = e as {
      id: string;
      first_name: string | null;
      last_name: string | null;
      employee_number: string | null;
    };
    const name = `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim();
    const label = row.employee_number
      ? `${row.employee_number} · ${name || row.employee_number}`
      : name || row.id.slice(0, 8);
    out.push({ type: "hr_employee", id: row.id, label });
  }

  return out;
}

type LinkInput = {
  linkedEntityType?: TenantTaskLinkType | "" | null;
  linkedEntityId?: string | null;
  linkedEntityLabel?: string | null;
};

function normalizeLinkInput(input: LinkInput): {
  linked_entity_type: TenantTaskLinkType | null;
  linked_entity_id: string | null;
  linked_entity_label: string | null;
} {
  const type = input.linkedEntityType?.trim() || null;
  if (!type) {
    return { linked_entity_type: null, linked_entity_id: null, linked_entity_label: null };
  }

  if (isTextOnlyTaskLinkType(type)) {
    const label = input.linkedEntityLabel?.trim() || null;
    if (!label) {
      return { linked_entity_type: null, linked_entity_id: null, linked_entity_label: null };
    }
    return {
      linked_entity_type: type as TenantTaskLinkType,
      linked_entity_id: null,
      linked_entity_label: label,
    };
  }

  const id = input.linkedEntityId?.trim() || null;
  if (!id) {
    return { linked_entity_type: null, linked_entity_id: null, linked_entity_label: null };
  }
  return {
    linked_entity_type: type as TenantTaskLinkType,
    linked_entity_id: id,
    linked_entity_label: input.linkedEntityLabel?.trim() || null,
  };
}

export async function createTenantTask(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    createdBy: string;
    title: string;
    description?: string | null;
    priority?: TenantTaskPriority;
    startDate?: string | null;
    dueDate?: string | null;
    assigneeUserId?: string | null;
    linkedEntityType?: TenantTaskLinkType | "" | null;
    linkedEntityId?: string | null;
    linkedEntityLabel?: string | null;
    status?: TenantTaskStatus;
  },
): Promise<{ ok: true; task: TenantTask } | { ok: false; error: string }> {
  const title = input.title.trim();
  if (!title) return { ok: false, error: "title_required" };

  const link = normalizeLinkInput(input);

  let status = input.status;
  if (!status) {
    const catalog = await ensureAndLoadTenantTaskStatuses(supabase, input.tenantId);
    status = defaultCreateStatus(catalog) ?? undefined;
    if (!status) return { ok: false, error: "no_active_status" };
  }

  const { data, error } = await supabase
    .from("tenant_tasks")
    .insert({
      tenant_id: input.tenantId,
      created_by: input.createdBy,
      title,
      description: input.description?.trim() || null,
      priority: input.priority ?? "normal",
      start_date: input.startDate || null,
      due_date: input.dueDate || null,
      assignee_user_id: input.assigneeUserId || null,
      status,
      ...link,
    })
    .select("*")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };
  return { ok: true, task: mapTenantTaskRow(data as TenantTaskRow) };
}

export async function updateTenantTask(
  supabase: SupabaseClient,
  taskId: string,
  input: {
    title?: string;
    description?: string | null;
    priority?: TenantTaskPriority;
    startDate?: string | null;
    dueDate?: string | null;
    assigneeUserId?: string | null;
    status?: TenantTaskStatus;
    linkedEntityType?: TenantTaskLinkType | "" | null;
    linkedEntityId?: string | null;
    linkedEntityLabel?: string | null;
    tags?: string[];
  },
): Promise<{ ok: true; task: TenantTask } | { ok: false; error: string }> {
  const payload: Record<string, unknown> = {};

  if (input.title !== undefined) {
    const title = input.title.trim();
    if (!title) return { ok: false, error: "title_required" };
    payload.title = title;
  }
  if (input.description !== undefined) {
    payload.description = input.description?.trim() || null;
  }
  if (input.priority !== undefined) payload.priority = input.priority;
  if (input.startDate !== undefined) payload.start_date = input.startDate || null;
  if (input.dueDate !== undefined) payload.due_date = input.dueDate || null;
  if (input.assigneeUserId !== undefined) payload.assignee_user_id = input.assigneeUserId || null;

  if (input.status !== undefined) {
    payload.status = input.status;
    const { data: taskRow, error: taskError } = await supabase
      .from("tenant_tasks")
      .select("tenant_id")
      .eq("id", taskId)
      .maybeSingle();
    if (taskError || !taskRow) return { ok: false, error: taskError?.message ?? "not_found" };
    const catalog = await ensureAndLoadTenantTaskStatuses(
      supabase,
      (taskRow as { tenant_id: string }).tenant_id,
    );
    payload.completed_at = completedAtForStatus(input.status, catalog, new Date().toISOString());
  }

  if (
    input.linkedEntityType !== undefined ||
    input.linkedEntityId !== undefined ||
    input.linkedEntityLabel !== undefined
  ) {
    const link = normalizeLinkInput({
      linkedEntityType: input.linkedEntityType,
      linkedEntityId: input.linkedEntityId,
      linkedEntityLabel: input.linkedEntityLabel,
    });
    Object.assign(payload, link);
  }

  if (input.tags !== undefined) {
    const normalized = normalizeTaskTags(input.tags);
    if (!normalized.ok) return { ok: false, error: normalized.error };
    payload.tags = normalized.tags;
  }

  const { data, error } = await supabase
    .from("tenant_tasks")
    .update(payload)
    .eq("id", taskId)
    .select("*")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "update_failed" };
  return { ok: true, task: mapTenantTaskRow(data as TenantTaskRow) };
}

export async function listTenantTaskTagSuggestions(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("tenant_tasks")
    .select("tags")
    .eq("tenant_id", tenantId)
    .limit(500);
  if (error || !data) return [];
  const merged: string[] = [];
  for (const row of data as { tags: string[] | null }[]) {
    for (const tag of row.tags ?? []) merged.push(tag);
  }
  return collectDistinctTaskTags(merged);
}

export async function updateTenantTaskStatus(
  supabase: SupabaseClient,
  taskId: string,
  status: TenantTaskStatus,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await updateTenantTask(supabase, taskId, { status });
  if (!result.ok) return result;
  return { ok: true };
}

export async function assignTenantTask(
  supabase: SupabaseClient,
  taskId: string,
  assigneeUserId: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await updateTenantTask(supabase, taskId, { assigneeUserId });
  if (!result.ok) return result;
  return { ok: true };
}
