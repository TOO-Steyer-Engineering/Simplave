"use client";

import { ContextTabs, SHELL_NESTED_CONTEXT_TABS_ORDER } from "@/components/nav/ContextTabs";
import { ShellTabChromeNavigation } from "@/components/nav/ShellTabChromeNavigation";
import { useT } from "@/i18n/useT";
import {
  CONTACT_DETAIL_TABS,
  type ContactDetailTab,
} from "@/lib/finance/partners-contacts-hub-url";

function contactTabLabelKey(tab: ContactDetailTab): string {
  switch (tab) {
    case "core":
      return "finance.partners.detailTabs.core";
    case "notes":
      return "finance.partners.detailTabs.notes";
    default:
      return "finance.partners.detailTabs.core";
  }
}

type Props = {
  tab: ContactDetailTab;
  onTabChange: (tab: ContactDetailTab) => void;
  placement: "shell" | "panel";
};

export function ContactDetailContextTabs({ tab, onTabChange, placement }: Props) {
  const t = useT();
  const items = CONTACT_DETAIL_TABS.map((id) => ({
    id,
    label: t(contactTabLabelKey(id)),
  }));
  const ariaLabel = t("financeContacts.title");

  if (placement === "shell") {
    return (
      <ContextTabs
        placement="shell"
        order={SHELL_NESTED_CONTEXT_TABS_ORDER}
        tabs={items}
        activeTab={tab}
        onTabChange={(id) => onTabChange(id as ContactDetailTab)}
        ariaLabel={ariaLabel}
      />
    );
  }

  return (
    <nav aria-label={ariaLabel} className="min-w-0 flex-1">
      <ShellTabChromeNavigation
        items={items}
        activeId={tab}
        onSelect={(id) => onTabChange(id as ContactDetailTab)}
        variant="shell"
        className="min-w-0"
      />
    </nav>
  );
}

/** Gleiche Höhe wie Shell-Subheader-Chrome (h-9 ≈ Listen-„Aktionen“-Zeile). */
export const CONTACT_HUB_PANEL_HEAD_CLASS =
  "flex h-9 min-h-9 shrink-0 items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3";
