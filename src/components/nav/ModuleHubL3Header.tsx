"use client";

import { Suspense } from "react";
import { ContextTabs, useContextTabParam } from "@/components/nav/ContextTabs";
import { useT } from "@/i18n/useT";

type ModuleHubL3HeaderProps<T extends string> = {
  tabs: readonly T[];
  defaultTab: T;
  labelKeys: Record<T, string>;
};

function ModuleHubL3Tabs<T extends string>({
  tabs,
  defaultTab,
  labelKeys,
}: ModuleHubL3HeaderProps<T>) {
  const t = useT();
  const { tab, setTab } = useContextTabParam(tabs, defaultTab);
  const items = tabs.map((id) => ({
    id,
    label: t(labelKeys[id]),
  }));

  return (
    <ContextTabs
      placement="shell"
      tabs={items}
      activeTab={tab}
      onTabChange={(id) => setTab(id as T)}
    />
  );
}

/** Shared L3 chrome for Unternehmen module hubs — tabs in the page subheader. */
export function ModuleHubL3Header<T extends string>(props: ModuleHubL3HeaderProps<T>) {
  return (
    <Suspense fallback={null}>
      <ModuleHubL3Tabs {...props} />
    </Suspense>
  );
}
