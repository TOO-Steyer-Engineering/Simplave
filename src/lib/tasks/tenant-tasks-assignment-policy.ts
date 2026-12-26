import type { SupabaseClient } from "@supabase/supabase-js";

/** Rollen, die bei Policy „managers_assign_all“ an alle zuweisen dürfen. */
export const TASKS_MANAGER_ASSIGN_ROLE_CODES = [
  "admin",
  "IT/Admin",
  "office",
  "hr",
  "HR",
  "project_lead",
  "site_manager",
  "manager",
] as const;

export type TasksAssignmentPolicy = "all_members" | "managers_assign_all" | "self_only";

export type TasksAssignmentContext = {
  policy: TasksAssignmentPolicy;
  canAssignToOthers: boolean;
};

export async function loadTasksAssignmentPolicy(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<TasksAssignmentPolicy> {
  const { data } = await supabase
    .from("tenant_settings")
    .select("tasks_assignment_policy")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  const raw = (data as { tasks_assignment_policy?: string } | null)?.tasks_assignment_policy;
  if (raw === "managers_assign_all" || raw === "self_only") return raw;
  return "all_members";
}

export async function loadTasksUserCanAssignToOthers(
  supabase: SupabaseClient,
  policy: TasksAssignmentPolicy,
): Promise<boolean> {
  if (policy === "all_members") return true;
  if (policy === "self_only") return false;
  const { data, error } = await supabase.rpc("has_tenant_role", {
    role_codes: [...TASKS_MANAGER_ASSIGN_ROLE_CODES],
  });
  return !error && data === true;
}

export async function loadTasksAssignmentContext(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<TasksAssignmentContext> {
  const policy = await loadTasksAssignmentPolicy(supabase, tenantId);
  const canAssignToOthers = await loadTasksUserCanAssignToOthers(supabase, policy);
  return { policy, canAssignToOthers };
}

export function validateTaskAssigneeForActor(
  assigneeUserId: string | null | undefined,
  actorUserId: string,
  canAssignToOthers: boolean,
): { ok: true } | { ok: false; error: "invalid_assignee" | "assignee_forbidden" } {
  const assignee = assigneeUserId?.trim() || null;
  if (!assignee) return { ok: true };
  if (canAssignToOthers) return { ok: true };
  if (assignee === actorUserId) return { ok: true };
  return { ok: false, error: "assignee_forbidden" };
}

export function filterAssigneeOptionsForActor(
  options: { userId: string; displayName: string; tier?: "manager" | "member" }[],
  actorUserId: string,
  canAssignToOthers: boolean,
): { userId: string; displayName: string; tier?: "manager" | "member" }[] {
  if (canAssignToOthers) return options;
  return options.filter((o) => o.userId === actorUserId);
}

export function canEditTenantTask(
  task: { createdBy: string; assigneeUserId: string | null },
  actorUserId: string,
  canAssignToOthers: boolean,
): boolean {
  return (
    canAssignToOthers ||
    task.createdBy === actorUserId ||
    task.assigneeUserId === actorUserId
  );
}
