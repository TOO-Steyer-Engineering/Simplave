"use client";

import { useCallback, useMemo, useState } from "react";
import { Settings2, ClipboardList } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  useAreaCreateActionBridge,
  useRegisterAreaCreateActions,
} from "@/components/shell/AreaCreateContext";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { Button } from "@/components/ui/button";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import type { AreaCreateAction } from "@/lib/shell/filter-area-create-actions";
import {
  accessHubUrl,
  accessSettingsUrl,
  isCompanyAccessHubPath,
  parseAccessSettingsPanel,
  type AccessSettingsPanel,
  type AccessSettingsUrlParams,
} from "@/lib/settings/access-settings-url";
import type { ManagedUserAdminPageData } from "@/lib/settings/managed-user-admin.types";
import { useAccessSettingsNav } from "@/lib/settings/use-access-settings-nav";
import {
  useClearListSearchQuery,
  useListSearchQuery,
} from "@/lib/search/use-list-search-query";
import type { TasksAssignmentPolicy } from "@/lib/tasks/tenant-tasks-assignment-policy";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import { AccessFiltersPopover } from "./AccessFiltersPopover";
import { AccessInviteUserDialog } from "./AccessInviteUserDialog";
import { AccessTaskAssignmentDialog } from "./AccessTaskAssignmentDialog";
import { AccessUserDetailPanel } from "./AccessUserDetailPanel";
import { AccessUserListPanel } from "./AccessUserListPanel";
import { ManageRolesDialog } from "./ManageRolesDialog";

const USER_LIST_MIN_PX = 280;
const USER_DETAIL_MIN_PX = 520;
const HUB_SHELL_CLASS =
  "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";

const ACCESS_INVITE_CREATE_ACTION: AreaCreateAction = {
  id: "company.inviteUser",
  areaKey: "company",
  labelKey: "settings.access.invite.addButton",
  permissionAnyOf: [],
};

function resolveAccessPanel(
  pathname: string,
  section: string | null,
): AccessSettingsPanel | null {
  const fromPath = parseAccessSettingsPanel(pathname);
  if (fromPath) return fromPath;
  if (pathname !== Routes.company.overview) return null;
  if (section === "roles") return "roles";
  if (section === "taskAssignment") return "assignment";
  return null;
}

function filterAccessUsers(
  users: ManagedUserAdminPageData["users"],
  query: string,
  status: AccessSettingsUrlParams["status"],
  role: string,
) {
  return users.filter((user) => {
    const queryMatch =
      !query ||
      `${user.displayName ?? ""} ${user.email ?? ""}`
        .toLowerCase()
        .includes(query.toLowerCase());
    const statusMatch =
      !status || (status === "active" ? !user.suspended : user.suspended);
    const roleMatch =
      !role ||
      (role === "__none__"
        ? user.roleIds.length === 0
        : user.roleIds.includes(role));
    return queryMatch && statusMatch && roleMatch;
  });
}

type Props = {
  data: ManagedUserAdminPageData;
  params: AccessSettingsUrlParams;
  assignmentPolicy?: TasksAssignmentPolicy;
  statuses?: TenantTaskStatusCatalogRow[];
  canManageStatuses?: boolean;
  taskCountsByStatus?: Record<string, number>;
};

export function AccessClient({
  data,
  params,
  assignmentPolicy = "all_members",
  statuses = [],
  canManageStatuses = false,
  taskCountsByStatus = {},
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const navigate = useAccessSettingsNav();
  const panel = resolveAccessPanel(pathname, searchParams.get("section"));
  const closePanelHref =
    pathname === Routes.company.overview
      ? `${Routes.company.overview}?tab=zugriff`
      : accessSettingsUrl(params);
  const [inviteOpen, setInviteOpen] = useState(false);
  useRegisterAreaCreateActions([ACCESS_INVITE_CREATE_ACTION]);
  const openInvite = useCallback(() => setInviteOpen(true), []);
  useAreaCreateActionBridge(ACCESS_INVITE_CREATE_ACTION.id, openInvite);
  const activeRolesManagerCount = data.users.filter(
    (user) => user.profileActive && !user.suspended && user.hasRolesManage,
  ).length;

  const filteredUsers = useMemo(
    () => filterAccessUsers(data.users, search, params.status, params.role),
    [data.users, params.role, params.status, search],
  );

  const browseFiltersActive = Boolean(search || params.status || params.role);

  const openAccessPanel = useCallback(
    (next: AccessSettingsPanel) => {
      if (isCompanyAccessHubPath(pathname)) {
        router.push(
          accessHubUrl(
            params,
            pathname,
            next === "roles" ? "roles" : "taskAssignment",
          ),
        );
        return;
      }
      router.push(
        next === "roles"
          ? Routes.settings.accessRoles
          : Routes.settings.accessTaskAssignment,
      );
    },
    [params, pathname, router],
  );

  const accessPanelButtons = (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
        aria-label={t("settings.access.actions.manageRoles")}
        onClick={() => openAccessPanel("roles")}
      >
        <Settings2 className="size-3.5" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
        aria-label={t("settings.access.actions.taskAssignment")}
        onClick={() => openAccessPanel("assignment")}
      >
        <ClipboardList className="size-3.5" aria-hidden />
      </Button>
    </>
  );

  const accessListFilters = (
    <AccessFiltersPopover
      status={params.status}
      role={params.role}
      roles={data.roles}
      filtersActive={Boolean(params.status || params.role)}
      onStatusChange={(status) => navigate({ status })}
      onRoleChange={(role) => navigate({ role })}
    />
  );

  const accessListToolbar = (
    <>
      {accessPanelButtons}
      {accessListFilters}
    </>
  );

  const accessListHeaderActions = !isMobile ? accessListToolbar : null;

  function resetBrowseFilters() {
    clearListSearchQuery();
    navigate({ q: "", status: "", role: "" });
  }

  const listPanel = (
    <AccessUserListPanel
      users={data.users}
      params={{ ...params, q: search }}
      selectedUserId={params.userId || (!isMobile ? data.selectedUser?.id ?? "" : "")}
      onSelect={(userId) => navigate({ userId, tab: "account" })}
      headerActions={accessListHeaderActions}
    />
  );

  const detailPanel = (
    <AccessUserDetailPanel
      user={data.selectedUser}
      tab={params.tab}
      onTabChange={(tab) => navigate({ tab })}
      onBack={isMobile ? () => navigate({ userId: "" }) : undefined}
      roles={data.roles}
      actorUserId={data.actorUserId}
      activeRolesManagerCount={activeRolesManagerCount}
      employeeFormOptions={data.employeeFormOptions}
    />
  );

  return (
    <ListBrowsePageFrame>
      {isMobile ? (
        <ListBrowsePageHeader
          title={t("settings.access.title")}
          searchId="access-user-search"
          searchValue={search}
          onSearchChange={() => {}}
          searchPlaceholder={t("settings.access.users.searchPlaceholder")}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          toolbarEnd={accessListToolbar}
        />
      ) : null}

      <ListBrowseTableSlot fillAvailable>
        <div className={HUB_SHELL_CLASS}>
          {isMobile ? (
            params.userId && data.selectedUser ? detailPanel : listPanel
          ) : (
            <ResizablePanelGroup
              orientation="horizontal"
              className="min-h-0 min-w-0 flex-1 overflow-hidden"
            >
              <ResizablePanel
                id="access-users"
                defaultSize="34%"
                minSize={`${USER_LIST_MIN_PX}px`}
                className="min-w-0 overflow-hidden"
              >
                <div className="h-full min-h-0 min-w-0 overflow-hidden">{listPanel}</div>
              </ResizablePanel>
              <ResizableHandle />
              <ResizablePanel
                id="access-user-detail"
                defaultSize="66%"
                minSize={`${USER_DETAIL_MIN_PX}px`}
                className="min-w-0 overflow-hidden"
              >
                <div className="h-full min-h-0 min-w-0 overflow-hidden">{detailPanel}</div>
              </ResizablePanel>
            </ResizablePanelGroup>
          )}
        </div>
      </ListBrowseTableSlot>

      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filteredUsers.length} {t("settings.access.title")}
      </div>

      <AccessInviteUserDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        roles={data.roles}
        onCreated={(userId) => navigate({ userId, tab: "account" })}
      />
      <ManageRolesDialog
        open={panel === "roles"}
        onOpenChange={(open) => {
          if (!open) router.push(closePanelHref);
        }}
        roles={data.roles}
      />
      <AccessTaskAssignmentDialog
        open={panel === "assignment"}
        onOpenChange={(open) => {
          if (!open) router.push(closePanelHref);
        }}
        initial={{ tasks_assignment_policy: assignmentPolicy }}
        statuses={statuses}
        canManageStatuses={canManageStatuses}
        taskCountsByStatus={taskCountsByStatus}
      />
    </ListBrowsePageFrame>
  );
}
