"use client";

import { Suspense } from "react";
import { ContextTabs, useContextTabParam } from "@/components/nav/ContextTabs";
import { useT } from "@/i18n/useT";
import {
  DEFAULT_EMPLOYEE_DETAIL_TAB,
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

function EmployeeDetailL3Tabs() {
  const t = useT();
  const { tab, setTab } = useContextTabParam(EMPLOYEE_DETAIL_TABS, DEFAULT_EMPLOYEE_DETAIL_TAB);
  const tabs = EMPLOYEE_DETAIL_TABS.map((id) => ({
    id,
    label: t(employeeTabLabelKey(id)),
  }));

  return (
    <ContextTabs
      placement="shell"
      tabs={tabs}
      activeTab={tab}
      onTabChange={(id) => setTab(id as EmployeeDetailTab)}
    />
  );
}

/** Mitarbeiter-Detail L3-Chrome: Tabs im Subheader wie bei Projekten. */
export function EmployeeDetailHeader() {
  return (
    <Suspense fallback={null}>
      <EmployeeDetailL3Tabs />
    </Suspense>
  );
}
