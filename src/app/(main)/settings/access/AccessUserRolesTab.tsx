"use client";

import { XIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/useT";
import { accessForModule, ACCESS_MATRIX_ROWS, ACCESS_MODULES } from "@/lib/permissions/access-matrix";
import type { ManagedRole, ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import {
  hasProtectedAssignedRole,
  isManagedUserRoleRemovalBlocked,
} from "@/lib/settings/managed-user-role-removal";
import {
  resolveManagedUserErrorMessage,
  useManagedUserActionRunner,
} from "@/lib/settings/use-managed-user-action-runner";
import { useAccessBrowseLayout } from "@/lib/settings/use-access-browse-layout";
import {
  AccessBrowseTable,
  type PermissionOverrideChoice,
} from "./AccessBrowseTable";
import { assignUserRole, removeUserRole, setPermissionOverride } from "./actions";

type Props = {
  user: ManagedUserDetail;
  roles: ManagedRole[];
  actorUserId: string;
  activeRolesManagerCount: number;
};

export function AccessUserRolesTab({
  user,
  roles,
  actorUserId,
  activeRolesManagerCount,
}: Props) {
  const t = useT();
  const errorMessage = (code: string) => resolveManagedUserErrorMessage(t, code);
  const { runManagedUserAction, pending, partialFailure, dismissPartialFailure } =
    useManagedUserActionRunner();
  const layout = useAccessBrowseLayout();

  const roleById = new Map(roles.map((role) => [role.id, role]));
  const availableRoles = roles.filter((role) => !user.roleIds.includes(role.id));
  const isSelf = actorUserId === user.id;
  const showLastManagerHint = hasProtectedAssignedRole({
    user,
    roles,
    activeRolesManagerCount,
    pending,
  });
  const isRoleRemovalBlocked = (roleId: string) =>
    isManagedUserRoleRemovalBlocked({
      roleId,
      user,
      roles,
      activeRolesManagerCount,
      pending,
    });

  async function handleAssignRole(roleId: string) {
    const role = roleById.get(roleId);
    await runManagedUserAction(() => assignUserRole(user.id, roleId), {
      successMessage: t("settings.access.actions.roleAssigned", {
        role: role?.name ?? roleId,
      }),
      errorMessage,
    });
  }

  async function handleRemoveRole(roleId: string) {
    const role = roleById.get(roleId);
    await runManagedUserAction(() => removeUserRole(user.id, roleId), {
      successMessage: t("settings.access.actions.roleRemoved", {
        role: role?.name ?? roleId,
      }),
      errorMessage,
    });
  }

  async function handleToggleOverride(
    moduleId: string,
    level: Parameters<typeof accessForModule>[2],
    next: PermissionOverrideChoice,
  ) {
    const mod = ACCESS_MODULES.find((item) => item.id === moduleId);
    const row = accessForModule(user.accessRows, moduleId, level, mod?.levelKeys);
    if (!row) return;
    const granted = next === "inherit" ? null : next === "grant";
    await runManagedUserAction(
      () => setPermissionOverride(user.id, row.permission_id, granted),
      { successMessage: t("settings.access.actions.overrideUpdated"), errorMessage },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {partialFailure ? (
        <Alert variant="destructive">
          <AlertTitle>{t("settings.access.errors.partialFailureTitle")}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{partialFailure.message}</span>
            <Button type="button" variant="ghost" size="sm" onClick={dismissPartialFailure}>
              {t("common.close")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
            {t("settings.access.roles.title")}
          </h3>
          {showLastManagerHint ? (
            <p className="text-xs text-muted-foreground">
              {isSelf
                ? t("settings.access.roles.lastManagerProtectedSelf")
                : t("settings.access.roles.lastManagerProtected")}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" aria-label={t("settings.access.roles.title")}>
          {user.roleIds.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("settings.access.roles.none")}</p>
          ) : (
            user.roleIds.map((roleId) => {
              const roleName = roleById.get(roleId)?.name ?? roleId;
              return (
                <Badge key={roleId} variant="outline" className="gap-1 py-0.5 pr-1">
                  <span className="truncate">{roleName}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="size-4 rounded-full p-0 hover:bg-destructive/10 hover:text-destructive"
                    aria-label={t("settings.access.actions.removeRoleLabel", { role: roleName })}
                    disabled={isRoleRemovalBlocked(roleId)}
                    onClick={() => handleRemoveRole(roleId)}
                  >
                    <XIcon />
                  </Button>
                </Badge>
              );
            })
          )}
        </div>

        <Select
          value={null}
          disabled={pending || availableRoles.length === 0}
          onValueChange={(value) => {
            if (!value) return;
            void handleAssignRole(value);
          }}
        >
          <SelectTrigger size="sm" className="w-56" aria-label={t("settings.access.roles.addPlaceholder")}>
            <SelectValue placeholder={t("settings.access.roles.addPlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {availableRoles.map((role) => (
                <SelectItem key={role.id} value={role.id}>
                  {role.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
            {t("settings.access.matrix.title")}
          </h3>
          <p className="text-xs text-muted-foreground">{t("settings.access.matrix.hint")}</p>
        </div>
        <AccessBrowseTable
          rows={ACCESS_MATRIX_ROWS}
          accessRows={user.accessRows}
          emptyMessage={t("common.noData")}
          pending={pending}
          layout={layout}
          onToggleOverride={handleToggleOverride}
        />
      </section>
    </div>
  );
}
