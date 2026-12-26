"use client";

import { BackButton } from "@/components/ui/back-button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { useT } from "@/i18n/useT";
import type { AccessSettingsTab } from "@/lib/settings/access-settings-url";
import type { EmployeeFormOptions } from "@/lib/hr/load-employee-form-options.server";
import type {
  ManagedRole,
  ManagedUserDetail,
} from "@/lib/settings/managed-user-admin.types";
import { EMPLOYEE_HUB_PANEL_HEAD_CLASS } from "@/app/(main)/dashboard/hr/hr-core-employees/EmployeeDetailContextTabs";
import { AccessUserAccountTab } from "./AccessUserAccountTab";
import { AccessUserAuditTab } from "./AccessUserAuditTab";
import { AccessUserDetailContextTabs } from "./AccessUserDetailContextTabs";
import { AccessUserRolesTab } from "./AccessUserRolesTab";
import { AccessUserSecurityTab } from "./AccessUserSecurityTab";
import { AccessUserTenantsTab } from "./AccessUserTenantsTab";

type Props = {
  user: ManagedUserDetail | null;
  tab: AccessSettingsTab;
  onTabChange: (tab: AccessSettingsTab) => void;
  onBack?: () => void;
  roles: ManagedRole[];
  actorUserId: string;
  activeRolesManagerCount: number;
  employeeFormOptions?: EmployeeFormOptions | null;
};

export function AccessUserDetailPanel({
  user,
  tab,
  onTabChange,
  onBack,
  roles,
  actorUserId,
  activeRolesManagerCount,
  employeeFormOptions = null,
}: Props) {
  const t = useT();

  if (!user) {
    return (
      <Empty className="h-full border-0">
        <EmptyHeader>
          <EmptyTitle>{t("settings.access.selectUser")}</EmptyTitle>
          <EmptyDescription>{t("settings.access.subtitle")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      {onBack ? (
        <header className={EMPLOYEE_HUB_PANEL_HEAD_CLASS}>
          <BackButton aria-label={t("common.back")} onClick={onBack} />
        </header>
      ) : null}
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        <div className="mb-4">
          <AccessUserDetailContextTabs tab={tab} onTabChange={onTabChange} placement="panel" />
        </div>
        {tab === "account" ? (
          <AccessUserAccountTab user={user} employeeFormOptions={employeeFormOptions} />
        ) : null}
        {tab === "access" ? (
          <AccessUserRolesTab
            user={user}
            roles={roles}
            actorUserId={actorUserId}
            activeRolesManagerCount={activeRolesManagerCount}
          />
        ) : null}
        {tab === "tenants" ? (
          <AccessUserTenantsTab user={user} />
        ) : null}
        {tab === "security" ? (
          <AccessUserSecurityTab
            user={user}
            actorUserId={actorUserId}
            activeRolesManagerCount={activeRolesManagerCount}
          />
        ) : null}
        {tab === "audit" ? (
          <AccessUserAuditTab
            entries={user.auditEntries}
            lastSignInAt={user.auth.lastSignInAt}
            mfaEnrolled={user.mfaEnrolled}
            mfaEnrolledAt={user.mfaEnrolledAt}
          />
        ) : null}
      </div>
    </section>
  );
}
