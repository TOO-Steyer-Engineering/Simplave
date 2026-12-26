"use client";

import { Suspense, useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ContextTabs,
  SHELL_CONTEXT_TABS_ORDER,
} from "@/components/nav/ContextTabs";
import { useT } from "@/i18n/useT";
import {
  ADMIN_L3_TABS,
  ADMIN_SECTIONS_BY_TAB,
  DEFAULT_ADMIN_L3_TAB,
  DEFAULT_ADMIN_ZUGRIFF_SECTION,
  adminSectionLabelKey,
  defaultAdminSectionForTab,
  resolveAdminSection,
  type AdminL3Tab,
} from "@/lib/nav/module-hub-tabs";
import { resolveContextTab } from "@/lib/nav/arni-menu-ia";

const ADMIN_TAB_NAV_KEYS: Record<AdminL3Tab, string> = {
  allgemein: "nav.settingsGeneral",
  unternehmen: "nav.settingsCompany",
  nummernkreise: "nav.sequences",
  zugriff: "settings.access.navTitle",
};

function AdminHubSelects() {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = resolveContextTab(
    searchParams.get("tab"),
    ADMIN_L3_TABS,
    DEFAULT_ADMIN_L3_TAB,
  );
  const section = resolveAdminSection(tab, searchParams.get("section"));

  const activeId = tab === "zugriff" ? tab : section;

  const items = useMemo(
    () =>
      ADMIN_L3_TABS.map((id) => {
        if (id === "zugriff") {
          return {
            id,
            label: t(ADMIN_TAB_NAV_KEYS[id]),
          };
        }
        return {
          id,
          label: t(ADMIN_TAB_NAV_KEYS[id]),
          children: ADMIN_SECTIONS_BY_TAB[id].map((sectionId) => ({
            id: sectionId,
            label: t(adminSectionLabelKey(id, sectionId)),
          })),
        };
      }),
    [t],
  );

  const navigate = useCallback(
    (id: string) => {
      let nextTab = tab;
      let nextSection = section;

      if ((ADMIN_L3_TABS as readonly string[]).includes(id)) {
        nextTab = id as AdminL3Tab;
        nextSection =
          nextTab === "zugriff"
            ? DEFAULT_ADMIN_ZUGRIFF_SECTION
            : defaultAdminSectionForTab(nextTab);
      } else {
        for (const candidate of ADMIN_L3_TABS) {
          if ((ADMIN_SECTIONS_BY_TAB[candidate] as readonly string[]).includes(id)) {
            nextTab = candidate;
            nextSection = id;
            break;
          }
        }
      }

      const params = new URLSearchParams(searchParams.toString());
      if (nextTab === DEFAULT_ADMIN_L3_TAB) params.delete("tab");
      else params.set("tab", nextTab);
      const defaultSection = defaultAdminSectionForTab(nextTab);
      if (nextSection === defaultSection) params.delete("section");
      else params.set("section", nextSection);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname);
    },
    [pathname, router, searchParams, tab],
  );

  return (
    <ContextTabs
      placement="shell"
      order={SHELL_CONTEXT_TABS_ORDER}
      ariaLabel={t("nav.settings.label")}
      tabs={items}
      activeTab={activeId}
      onTabChange={navigate}
    />
  );
}

/** L3 chrome for Unternehmen → Admin: Navigation-Menu-Cluster + Zugriffsverwaltung. */
export function AdminHubHeader() {
  return (
    <Suspense fallback={null}>
      <AdminHubSelects />
    </Suspense>
  );
}
