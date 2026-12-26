"use client";

import { ContextTabs, SHELL_NESTED_CONTEXT_TABS_ORDER } from "@/components/nav/ContextTabs";
import { ShellTabChromeNavigation } from "@/components/nav/ShellTabChromeNavigation";
import { useT } from "@/i18n/useT";
import {
  CUSTOMER_DETAIL_TABS,
  type CustomerDetailTab,
} from "@/lib/finance/partners-customers-hub-url";

function customerTabLabelKey(tab: CustomerDetailTab): string {
  switch (tab) {
    case "core":
      return "finance.partners.detailTabs.core";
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
  tab: CustomerDetailTab;
  onTabChange: (tab: CustomerDetailTab) => void;
  placement: "shell" | "panel";
};

export function CustomerDetailContextTabs({ tab, onTabChange, placement }: Props) {
  const t = useT();
  const items = CUSTOMER_DETAIL_TABS.map((id) => ({
    id,
    label: t(customerTabLabelKey(id)),
  }));
  const ariaLabel = t("finance.customers.title");

  if (placement === "shell") {
    return (
      <ContextTabs
        placement="shell"
        order={SHELL_NESTED_CONTEXT_TABS_ORDER}
        tabs={items}
        activeTab={tab}
        onTabChange={(id) => onTabChange(id as CustomerDetailTab)}
        ariaLabel={ariaLabel}
      />
    );
  }

  return (
    <nav aria-label={ariaLabel} className="min-w-0 flex-1">
      <ShellTabChromeNavigation
        items={items}
        activeId={tab}
        onSelect={(id) => onTabChange(id as CustomerDetailTab)}
        variant="shell"
        className="min-w-0"
      />
    </nav>
  );
}

/** Gleiche Höhe wie Shell-Subheader-Chrome (h-9 ≈ Listen-„Aktionen“-Zeile). */
export const CUSTOMER_HUB_PANEL_HEAD_CLASS =
  "flex h-9 min-h-9 shrink-0 items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3";
