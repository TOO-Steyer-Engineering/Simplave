"use client";

import { Suspense, useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ContextTabs,
  SHELL_CONTEXT_TABS_ORDER,
  type ContextTabItem,
} from "@/components/nav/ContextTabs";
import { useT } from "@/i18n/useT";
import { resolveContextTab } from "@/lib/nav/arni-menu-ia";
import {
  DEFAULT_LAGER_ASSETS_SECTION,
  DEFAULT_LAGER_L3_TAB,
  LAGER_ASSETS_SECTION_LABEL_KEYS,
  LAGER_ASSETS_SECTIONS,
  LAGER_L3_TABS,
  lagerChromeLeafTabs,
  resolveLagerAssetsSection,
  type LagerAssetsSection,
  type LagerL3Tab,
  type LagerLeafTab,
  LAGER_TAB_NAV_KEYS,
} from "@/lib/nav/module-hub-tabs";


function LagerHubChrome() {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = resolveContextTab(
    searchParams.get("tab"),
    LAGER_L3_TABS,
    DEFAULT_LAGER_L3_TAB,
  ) as LagerL3Tab;
  const section = resolveLagerAssetsSection(searchParams.get("section"));

  const activeTab = tab === "assets" ? section : tab;

  const items = useMemo(() => {
    const leafTabs = lagerChromeLeafTabs(LAGER_L3_TABS);
    const assetsItem: ContextTabItem = {
      id: "assets",
      label: t(LAGER_TAB_NAV_KEYS.assets),
      children: LAGER_ASSETS_SECTIONS.map((id) => ({
        id,
        label: t(LAGER_ASSETS_SECTION_LABEL_KEYS[id]),
      })),
    };
    const result: ContextTabItem[] = [];
    for (const id of leafTabs) {
      result.push({
        id,
        label: t(LAGER_TAB_NAV_KEYS[id]),
      });
      if (id === "overview") {
        result.push(assetsItem);
      }
    }
    return result;
  }, [t]);

  const navigate = useCallback(
    (id: string) => {
      const isAssetsSection = (LAGER_ASSETS_SECTIONS as readonly string[]).includes(id);
      const nextTab: LagerL3Tab = isAssetsSection ? "assets" : (id as LagerLeafTab);
      const nextSection = isAssetsSection ? (id as LagerAssetsSection) : undefined;

      const params = new URLSearchParams(searchParams.toString());
      if (nextTab === DEFAULT_LAGER_L3_TAB) params.delete("tab");
      else params.set("tab", nextTab);
      if (nextTab === "assets") {
        const sectionValue = nextSection ?? DEFAULT_LAGER_ASSETS_SECTION;
        if (sectionValue === DEFAULT_LAGER_ASSETS_SECTION) params.delete("section");
        else params.set("section", sectionValue);
      } else {
        params.delete("section");
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname);
    },
    [pathname, router, searchParams],
  );

  return (
    <ContextTabs
      placement="shell"
      order={SHELL_CONTEXT_TABS_ORDER}
      ariaLabel={t("nav.inventory")}
      tabs={items}
      activeTab={activeTab}
      onTabChange={navigate}
    />
  );
}

export function LagerHubHeader() {
  return (
    <Suspense fallback={null}>
      <LagerHubChrome />
    </Suspense>
  );
}
