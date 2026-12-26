"use client";

import { ContextTabs, SHELL_NESTED_CONTEXT_TABS_ORDER } from "@/components/nav/ContextTabs";
import { ShellTabChromeNavigation } from "@/components/nav/ShellTabChromeNavigation";
import { useT } from "@/i18n/useT";
import {
  EMPLOYEE_DETAIL_TABS,
  type EmployeeDetailTab,
} from "@/lib/hr/employee-detail-href";

const BASE = "dashboard.personnel.hrCore.employees" as const;

function employeeTabLabelKey(tab: EmployeeDetailTab): string {
  switch (tab) {
    case "core":
      return `${BASE}.sections.core`;
    case "org":
      return `${BASE}.sections.org`;
    case "profile":
      return `${BASE}.sections.contactAddress`;
    case "employment":
      return `${BASE}.sections.employment`;
    case "documents":
      return `${BASE}.sections.documents`;
    case "pay":
      return `${BASE}.sections.pay`;
    case "assignments":
      return `${BASE}.sections.assignments`;
    case "roles":
      return `${BASE}.sections.roles`;
    case "custom":
      return `${BASE}.sections.custom`;
    case "history":
      return `${BASE}.sections.history`;
    default:
      return `${BASE}.sections.core`;
  }
}

type Props = {
  tab: EmployeeDetailTab;
  onTabChange: (tab: EmployeeDetailTab) => void;
  placement: "shell" | "panel";
};

export function EmployeeDetailContextTabs({ tab, onTabChange, placement }: Props) {
  const t = useT();
  const items = EMPLOYEE_DETAIL_TABS.map((id) => ({
    id,
    label: t(employeeTabLabelKey(id)),
  }));
  const ariaLabel = t(`${BASE}.form.employeeLabel`);

  if (placement === "shell") {
    return (
      <ContextTabs
        placement="shell"
        order={SHELL_NESTED_CONTEXT_TABS_ORDER}
        tabs={items}
        activeTab={tab}
        onTabChange={(id) => onTabChange(id as EmployeeDetailTab)}
        ariaLabel={ariaLabel}
      />
    );
  }

  return (
    <nav aria-label={ariaLabel} className="min-w-0 flex-1">
      <ShellTabChromeNavigation
        items={items}
        activeId={tab}
        onSelect={(id) => onTabChange(id as EmployeeDetailTab)}
        variant="shell"
        className="min-w-0"
      />
    </nav>
  );
}

/** Gleiche Höhe wie Shell-Subheader-Chrome (h-9 ≈ Listen-„Aktionen“-Zeile). */
export const EMPLOYEE_HUB_PANEL_HEAD_CLASS =
  "flex h-9 min-h-9 shrink-0 items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3";
