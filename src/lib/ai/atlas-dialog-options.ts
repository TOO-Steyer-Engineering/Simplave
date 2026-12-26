"use server";

import { createClient } from "@/lib/database/server";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { loadTasksAssignmentContext } from "@/lib/tasks/tenant-tasks-assignment-policy";
import { listTenantTaskAssigneeOptions, listTenantTaskLinkOptions } from "@/lib/tasks/tenant-tasks-service";
import type { TenantTaskAssigneeOption, TenantTaskLinkOption } from "@/lib/tasks/tenant-tasks-types";

export async function loadAtlasTaskDialogOptions(): Promise<{
  currentUserId: string;
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  canAssignToOthers: boolean;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const tenantId = await resolveEffectiveTenantId();
  if (!user || !tenantId) {
    return { currentUserId: "", assigneeOptions: [], linkOptions: [], canAssignToOthers: false };
  }

  const [assigneeOptions, linkOptions, assignment] = await Promise.all([
    listTenantTaskAssigneeOptions(supabase, tenantId),
    listTenantTaskLinkOptions(supabase, tenantId),
    loadTasksAssignmentContext(supabase, tenantId),
  ]);
  return {
    currentUserId: user.id,
    assigneeOptions,
    linkOptions,
    canAssignToOthers: assignment.canAssignToOthers,
  };
}
