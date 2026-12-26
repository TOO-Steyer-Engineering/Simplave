"use client";

import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import type { AccessSettingsUrlParams } from "@/lib/settings/access-settings-url";
import type { ManagedRole } from "@/lib/settings/managed-user-admin.types";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";

type Props = {
  status: AccessSettingsUrlParams["status"];
  role: string;
  roles: ManagedRole[];
  filtersActive: boolean;
  onStatusChange: (status: AccessSettingsUrlParams["status"]) => void;
  onRoleChange: (role: string) => void;
};

export function AccessFiltersPopover({
  status,
  role,
  roles,
  filtersActive,
  onStatusChange,
  onRoleChange,
}: Props) {
  const t = useT();
  const title = t("settings.access.filters.title");

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={title} filtersActive={filtersActive} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{title}</PopoverTitle>
        </PopoverHeader>

        <div className="grid gap-3">
          <div className={formDialogFieldStackClass}>
            <label
              className="text-xs font-medium text-muted-foreground"
              htmlFor="access-status-filter"
            >
              {t("settings.access.users.statusFilterLabel")}
            </label>
            <NativeSelect
              id="access-status-filter"
              size="sm"
              className={formDialogControlClass}
              value={status}
              onChange={(event) =>
                onStatusChange(event.target.value as AccessSettingsUrlParams["status"])
              }
            >
              <option value="">{t("settings.access.filters.statusAll")}</option>
              <option value="active">{t("settings.access.filters.statusActive")}</option>
              <option value="suspended">{t("settings.access.filters.statusSuspended")}</option>
            </NativeSelect>
          </div>

          <div className={formDialogFieldStackClass}>
            <label
              className="text-xs font-medium text-muted-foreground"
              htmlFor="access-role-filter"
            >
              {t("settings.access.users.roleFilterLabel")}
            </label>
            <NativeSelect
              id="access-role-filter"
              size="sm"
              className={formDialogControlClass}
              value={role}
              onChange={(event) => onRoleChange(event.target.value)}
            >
              <option value="">{t("settings.access.filters.roleAll")}</option>
              <option value="__none__">{t("settings.access.roles.none")}</option>
              {roles.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
