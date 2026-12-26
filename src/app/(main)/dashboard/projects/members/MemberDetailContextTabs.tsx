"use client";

import { ContextTabs, SHELL_NESTED_CONTEXT_TABS_ORDER } from "@/components/nav/ContextTabs";
import { ShellTabChromeNavigation } from "@/components/nav/ShellTabChromeNavigation";
import { useT } from "@/i18n/useT";
import {
  MEMBER_DETAIL_TABS,
  type MemberDetailTab,
} from "@/lib/finance/partners-members-hub-url";

function memberTabLabelKey(tab: MemberDetailTab): string {
  switch (tab) {
    case "core":
      return "finance.partners.detailTabs.projects";
    case "notes":
      return "finance.partners.detailTabs.notes";
    default:
      return "finance.partners.detailTabs.projects";
  }
}

type Props = {
  tab: MemberDetailTab;
  onTabChange: (tab: MemberDetailTab) => void;
  placement: "shell" | "panel";
};

export function MemberDetailContextTabs({ tab, onTabChange, placement }: Props) {
  const t = useT();
  const items = MEMBER_DETAIL_TABS.map((id) => ({
    id,
    label: t(memberTabLabelKey(id)),
  }));
  const ariaLabel = t("projects.members.pageTitle");

  if (placement === "shell") {
    return (
      <ContextTabs
        placement="shell"
        order={SHELL_NESTED_CONTEXT_TABS_ORDER}
        tabs={items}
        activeTab={tab}
        onTabChange={(id) => onTabChange(id as MemberDetailTab)}
        ariaLabel={ariaLabel}
      />
    );
  }

  return (
    <nav aria-label={ariaLabel} className="min-w-0 flex-1">
      <ShellTabChromeNavigation
        items={items}
        activeId={tab}
        onSelect={(id) => onTabChange(id as MemberDetailTab)}
        variant="shell"
        className="min-w-0"
      />
    </nav>
  );
}

/** Gleiche Höhe wie Shell-Subheader-Chrome (h-9 ≈ Listen-„Aktionen“-Zeile). */
export const MEMBER_HUB_PANEL_HEAD_CLASS =
  "flex h-9 min-h-9 shrink-0 items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3";
