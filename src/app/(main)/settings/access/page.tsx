import type { ReactNode } from "react";

import { TreePageMain } from "@/components/layout/tree-page";
import {
  parseAccessSettingsParams,
  type AccessSettingsUrlParams,
} from "@/lib/settings/access-settings-url";
import Link from "next/link";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { loadManagedUserAdminPage } from "@/lib/settings/managed-user-admin.server";
import type { ManagedUserAdminPageData } from "@/lib/settings/managed-user-admin.types";
import type { TasksAssignmentPolicy } from "@/lib/tasks/tenant-tasks-assignment-policy";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import { ensureAndLoadTenantTaskStatuses } from "@/lib/tasks/tenant-task-statuses-service";
import { AccessClient } from "./AccessClient";

type AccessClientTransitionProps = {
  data: ManagedUserAdminPageData;
  params: AccessSettingsUrlParams;
  assignmentPolicy: TasksAssignmentPolicy;
  statuses: TenantTaskStatusCatalogRow[];
  canManageStatuses: boolean;
  taskCountsByStatus: Record<string, number>;
  profiles: Array<{
    id: string;
    display_name: string | null;
    email: string | null;
  }>;
  roles: Array<{ id: string; name: string }>;
  userRoles: Array<{ user_id: string; role_id: string }>;
  initialUserId: string | null;
  initialAccess: NonNullable<ManagedUserAdminPageData["selectedUser"]>["accessRows"];
};

const AccessClientTransition = AccessClient as unknown as (
  props: AccessClientTransitionProps,
) => ReactNode;

export default async function AccessSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = parseAccessSettingsParams(
    Object.fromEntries(
      Object.entries(raw).map(([key, value]) => [
        key,
        typeof value === "string" ? value : undefined,
      ]),
    ),
  );
  const data = await loadManagedUserAdminPage(params);
  const taskSettings = await loadAccessTaskSettings();
  const profiles = data.users.map((user) => ({
    id: user.id,
    display_name: user.displayName,
    email: user.email,
  }));
  const userRoles = data.users.flatMap((user) =>
    user.roleIds.map((roleId) => ({ user_id: user.id, role_id: roleId })),
  );

  const openPasswordRequests = await countOpenPasswordRequests(data.users.map((user) => user.id));
  const { t } = await getServerTranslator();

  return (
    <TreePageMain className="flex min-h-0 min-w-0 flex-1 flex-col">
      {openPasswordRequests > 0 ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          <span>{t("settings.passwordRequests.banner", { count: openPasswordRequests })}</span>
          <Link href={Routes.settings.accessPasswordRequests} className="font-medium underline underline-offset-2">
            {t("settings.passwordRequests.open")}
          </Link>
        </div>
      ) : null}
      <AccessClientTransition
        data={data}
        params={params}
        assignmentPolicy={taskSettings.assignmentPolicy}
        statuses={taskSettings.statuses}
        canManageStatuses={taskSettings.canManageStatuses}
        taskCountsByStatus={taskSettings.taskCountsByStatus}
        profiles={profiles}
        roles={data.roles.map((role) => ({ id: role.id, name: role.name }))}
        userRoles={userRoles}
        initialUserId={data.selectedUser?.id ?? null}
        initialAccess={data.selectedUser?.accessRows ?? []}
      />
    </TreePageMain>
  );
}

async function countOpenPasswordRequests(userIds: string[]): Promise<number> {
  if (userIds.length === 0) return 0;
  const service = await createServiceRoleClient();
  const { count } = await service
    .from("password_reset_requests")
    .select("id", { count: "exact", head: true })
    .eq("status", "open")
    .in("user_id", userIds);
  return count ?? 0;
}

type AccessTaskSettings = {
  assignmentPolicy: TasksAssignmentPolicy;
  statuses: TenantTaskStatusCatalogRow[];
  canManageStatuses: boolean;
  taskCountsByStatus: Record<string, number>;
};

async function loadAccessTaskSettings(): Promise<AccessTaskSettings> {
  const supabase = await createClient();
  const tenantId = await getSessionTenantId();
  if (!tenantId) {
    return {
      assignmentPolicy: "all_members",
      statuses: [],
      canManageStatuses: false,
      taskCountsByStatus: {},
    };
  }

  const [{ data: settingsRow }, { data: isAdmin }, statuses, { data: taskRows }] =
    await Promise.all([
      supabase
        .from("tenant_settings")
        .select("tasks_assignment_policy")
        .eq("tenant_id", tenantId)
        .maybeSingle(),
      supabase.rpc("has_tenant_role", {
        role_codes: ["admin", "IT/Admin", "office"],
      }),
      ensureAndLoadTenantTaskStatuses(supabase, tenantId),
      supabase.from("tenant_tasks").select("status").eq("tenant_id", tenantId),
    ]);

  const raw = (settingsRow as { tasks_assignment_policy?: string } | null)
    ?.tasks_assignment_policy;
  let assignmentPolicy: TasksAssignmentPolicy = "all_members";
  if (raw === "managers_assign_all" || raw === "self_only") {
    assignmentPolicy = raw;
  }

  const taskCountsByStatus: Record<string, number> = {};
  for (const row of taskRows ?? []) {
    const status = (row as { status?: string }).status;
    if (!status) continue;
    taskCountsByStatus[status] = (taskCountsByStatus[status] ?? 0) + 1;
  }

  return {
    assignmentPolicy,
    statuses,
    canManageStatuses: Boolean(isAdmin),
    taskCountsByStatus,
  };
}
