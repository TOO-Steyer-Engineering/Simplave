"use client";

import { Suspense, useCallback, useMemo } from "react";
import {
  ContextTabs,
  SHELL_CONTEXT_TABS_ORDER,
  useContextTabParam,
} from "@/components/nav/ContextTabs";
import { useT } from "@/i18n/useT";
import {
  type VertriebL3Tab,
  vertriebChromeAkquiseTabs,
  vertriebChromeAuftragTabs,
  vertriebChromeLeafTabs,
  VERTRIEB_TAB_NAV_KEYS,
} from "@/lib/nav/module-hub-tabs";


function VertriebHubChrome({
  tabs,
  defaultTab,
}: {
  tabs: readonly VertriebL3Tab[];
  defaultTab: VertriebL3Tab;
}) {
  const t = useT();
  const { tab, setTab } = useContextTabParam(tabs, defaultTab);

  const items = useMemo(() => {
    const akquise = vertriebChromeAkquiseTabs(tabs);
    const auftrag = vertriebChromeAuftragTabs(tabs);
    const leaf = vertriebChromeLeafTabs(tabs);
    const result = [];

    if (akquise.length > 0) {
      result.push({
        id: "akquise",
        label: t("nav.crm"),
        children: akquise.map((id) => ({
          id,
          label: t(VERTRIEB_TAB_NAV_KEYS[id]),
        })),
      });
    }
    if (auftrag.length > 0) {
      result.push({
        id: "auftrag",
        label: t("finance.navigation.groupAuftrag"),
        children: auftrag.map((id) => ({
          id,
          label: t(VERTRIEB_TAB_NAV_KEYS[id]),
        })),
      });
    }
    for (const id of leaf) {
      result.push({
        id,
        label: t(VERTRIEB_TAB_NAV_KEYS[id]),
      });
    }
    return result;
  }, [t, tabs]);

  const onTabChange = useCallback(
    (id: string) => {
      setTab(id as VertriebL3Tab);
    },
    [setTab],
  );

  return (
    <ContextTabs
      placement="shell"
      order={SHELL_CONTEXT_TABS_ORDER}
      ariaLabel={t("nav.sales")}
      tabs={items}
      activeTab={tab}
      onTabChange={onTabChange}
    />
  );
}

export function VertriebHubHeader({
  tabs,
  defaultTab,
}: {
  tabs: readonly VertriebL3Tab[];
  defaultTab: VertriebL3Tab;
}) {
  return (
    <Suspense fallback={null}>
      <VertriebHubChrome tabs={tabs} defaultTab={defaultTab} />
    </Suspense>
  );
}
