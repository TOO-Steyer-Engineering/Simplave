"use server";

import { revalidatePath } from "next/cache";
import { Routes } from "@/lib/routes";
import type { TasksAssignmentPolicy } from "@/lib/tasks/tenant-tasks-assignment-policy";
import { requireSettingsAdmin } from "./require-settings-admin";

export type TasksModuleSettingsInput = {
  tasks_assignment_policy: TasksAssignmentPolicy;
};

export async function saveTasksModuleSettings(
  input: TasksModuleSettingsInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireSettingsAdmin();
  if (!ctx.ok) return ctx;

  const policy = input.tasks_assignment_policy;
  if (policy !== "all_members" && policy !== "managers_assign_all" && policy !== "self_only") {
    return { ok: false, error: "validation" };
  }

  const { error } = await ctx.supabase
    .from("tenant_settings")
    .update({
      tasks_assignment_policy: policy,
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", ctx.tenantId);

  if (error) return { ok: false, error: error.message };

  revalidatePath(Routes.settings.access);
  revalidatePath(Routes.settings.accessTaskAssignment);
  revalidatePath(Routes.settings.modules.tasks);
  revalidatePath(Routes.tasks.root);
  revalidatePath(Routes.dashboard);
  return { ok: true };
}
