"use client";

import { Suspense, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContextTabs } from "@/components/nav/ContextTabs";
import { useT } from "@/i18n/useT";
import { stripPartnersEntitySelection } from "@/lib/finance/partners-hub-selection";
import { resolveContextTab } from "@/lib/nav/arni-menu-ia";
import {
  DEFAULT_PARTNER_L3_TAB,
  type PartnerL3Tab,
  PARTNER_TAB_NAV_KEYS,
} from "@/lib/nav/module-hub-tabs";


function PartnerHubTabs({ tabs }: { tabs: readonly PartnerL3Tab[] }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = resolveContextTab(
    searchParams.get("tab"),
    tabs,
    DEFAULT_PARTNER_L3_TAB,
  );

  const setTab = useCallback(
    (id: PartnerL3Tab) => {
      const params = stripPartnersEntitySelection(
        new URLSearchParams(searchParams.toString()),
      );
      if (id === DEFAULT_PARTNER_L3_TAB) params.delete("tab");
      else params.set("tab", id);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname);
    },
    [pathname, router, searchParams],
  );

  const items = tabs.map((id) => ({
    id,
    label: t(PARTNER_TAB_NAV_KEYS[id]),
  }));

  return (
    <ContextTabs
      placement="shell"
      tabs={items}
      activeTab={tab}
      onTabChange={(id) => setTab(id as PartnerL3Tab)}
    />
  );
}

export function PartnerHubHeader({ tabs }: { tabs: readonly PartnerL3Tab[] }) {
  return (
    <Suspense fallback={null}>
      <PartnerHubTabs tabs={tabs} />
    </Suspense>
  );
}
