"use client";

import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ContextTabs } from "@/components/nav/ContextTabs";
import { isShellHubNavItemActive } from "@/components/navigation/shell-hub-nav-utils";
import { useI18n } from "@/i18n/I18nProvider";
import { resolveSettingsClusterTabbar } from "@/lib/settings/settings-cluster-tabs";

/**
 * Cluster-Tabs (Allgemein / Unternehmen / Nummernkreise) als L3-Chrome:
 * ContextTabs-Look im Shell-Subheader, rechts von Erstellen.
 * Navigation bleibt route-basiert (kein Rebuild der Settings-Pages).
 */
export function SettingsClusterTabbar({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  const cluster = resolveSettingsClusterTabbar(pathname);

  if (!cluster) return <>{children}</>;

  const activeId =
    cluster.items.find((item) => isShellHubNavItemActive(item.href, pathname))?.href ??
    cluster.items[0]!.href;

  const tabs = cluster.items.map((item) => ({
    id: item.href,
    label: t(item.labelKey),
  }));

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <ContextTabs
        placement="shell"
        ariaLabel={t(cluster.titleKey)}
        tabs={tabs}
        activeTab={activeId}
        onTabChange={(id) => {
          if (id !== activeId) router.push(id);
        }}
      />
      {children}
    </div>
  );
}
