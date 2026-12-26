"use client";

import { ContextTabs } from "@/components/nav/ContextTabs";
import { ShellTabChromeNavigation } from "@/components/nav/ShellTabChromeNavigation";
import { useT } from "@/i18n/useT";
import {
  ACCESS_SETTINGS_TABS,
  type AccessSettingsTab,
} from "@/lib/settings/access-settings-url";

const TAB_LABEL_KEYS: Record<AccessSettingsTab, string> = {
  account: "settings.access.tabs.account",
  access: "settings.access.tabs.access",
  tenants: "settings.access.tabs.tenants",
  security: "settings.access.tabs.security",
  audit: "settings.access.tabs.audit",
};

type Props = {
  tab: AccessSettingsTab;
  onTabChange: (tab: AccessSettingsTab) => void;
  placement: "shell" | "panel";
};

export function AccessUserDetailContextTabs({ tab, onTabChange, placement }: Props) {
  const t = useT();
  const items = ACCESS_SETTINGS_TABS.map((id) => ({
    id,
    label: t(TAB_LABEL_KEYS[id]),
  }));
  const ariaLabel = t("settings.access.title");

  if (placement === "shell") {
    return (
      <ContextTabs
        placement="shell"
        tabs={items}
        activeTab={tab}
        onTabChange={(id) => onTabChange(id as AccessSettingsTab)}
        ariaLabel={ariaLabel}
      />
    );
  }

  return (
    <nav aria-label={ariaLabel} className="min-w-0 flex-1">
      <ShellTabChromeNavigation
        items={items}
        activeId={tab}
        onSelect={(id) => onTabChange(id as AccessSettingsTab)}
        variant="shell"
        className="min-w-0"
      />
    </nav>
  );
}
