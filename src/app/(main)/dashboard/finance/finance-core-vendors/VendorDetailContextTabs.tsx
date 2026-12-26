"use client";

import { ContextTabs, SHELL_NESTED_CONTEXT_TABS_ORDER } from "@/components/nav/ContextTabs";
import { ShellTabChromeNavigation } from "@/components/nav/ShellTabChromeNavigation";
import { useT } from "@/i18n/useT";
import {
  VENDOR_DETAIL_TABS,
  type VendorDetailTab,
} from "@/lib/finance/partners-vendors-hub-url";

function vendorTabLabelKey(tab: VendorDetailTab): string {
  switch (tab) {
    case "core":
      return "finance.partners.detailTabs.core";
    case "documents":
      return "purchaseOrders.vendorTab.documents";
    case "projects":
      return "purchaseOrders.vendorTab.projects";
    case "address":
      return "finance.partners.detailTabs.address";
    case "bank":
      return "finance.partners.detailTabs.bank";
    case "contacts":
      return "finance.partners.detailTabs.contacts";
    case "notes":
      return "finance.partners.detailTabs.notes";
    default:
      return "finance.partners.detailTabs.core";
  }
}

type Props = {
  tab: VendorDetailTab;
  onTabChange: (tab: VendorDetailTab) => void;
  placement: "shell" | "panel";
};

export function VendorDetailContextTabs({ tab, onTabChange, placement }: Props) {
  const t = useT();
  const items = VENDOR_DETAIL_TABS.map((id) => ({
    id,
    label: t(vendorTabLabelKey(id)),
  }));
  const ariaLabel = t("financeVendors.title");

  if (placement === "shell") {
    return (
      <ContextTabs
        placement="shell"
        order={SHELL_NESTED_CONTEXT_TABS_ORDER}
        tabs={items}
        activeTab={tab}
        onTabChange={(id) => onTabChange(id as VendorDetailTab)}
        ariaLabel={ariaLabel}
      />
    );
  }

  return (
    <nav aria-label={ariaLabel} className="min-w-0 flex-1">
      <ShellTabChromeNavigation
        items={items}
        activeId={tab}
        onSelect={(id) => onTabChange(id as VendorDetailTab)}
        variant="shell"
        className="min-w-0"
      />
    </nav>
  );
}

/** Gleiche Höhe wie Shell-Subheader-Chrome (h-9 ≈ Listen-„Aktionen“-Zeile). */
export const VENDOR_HUB_PANEL_HEAD_CLASS =
  "flex h-9 min-h-9 shrink-0 items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3";
