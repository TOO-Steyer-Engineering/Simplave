"use client";

import { useState } from "react";
import EmployeeDetailClient from "./[employeeId]/EmployeeDetailClient";
import type { EmployeeDetailPayload } from "./[employeeId]/types";
import { BackButton } from "@/components/ui/back-button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { useT } from "@/i18n/useT";
import type { EmployeeDetailTab } from "@/lib/hr/employee-detail-href";
import { EmployeeDetailActionBar } from "./EmployeeDetailActionBar";
import { EMPLOYEE_HUB_PANEL_HEAD_CLASS, EmployeeDetailContextTabs } from "./EmployeeDetailContextTabs";

const BASE = "dashboard.personnel.hrCore.employees" as const;

type Props = {
  data: EmployeeDetailPayload | null;
  tab: EmployeeDetailTab;
  onTabChange: (tab: EmployeeDetailTab) => void;
  onBack?: () => void;
};

export function EmployeeDetailPanel({
  data,
  tab,
  onTabChange,
  onBack,
}: Props) {
  const t = useT();
  const [tabFormDirty, setTabFormDirty] = useState(false);

  if (!data) {
    return (
      <Empty className="h-full border-0">
        <EmptyHeader>
          <EmptyTitle>{t(`${BASE}.list.selectEmployee`)}</EmptyTitle>
          <EmptyDescription>{t(`${BASE}.list.selectEmployeeHint`)}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      {onBack ? (
        <header className={EMPLOYEE_HUB_PANEL_HEAD_CLASS}>
          <BackButton aria-label={t("common.back")} onClick={onBack} />
        </header>
      ) : null}
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        <div className="mb-4">
          <EmployeeDetailContextTabs placement="panel" tab={tab} onTabChange={onTabChange} />
        </div>
        <EmployeeDetailClient data={data} tab={tab} onTabFormDirtyChange={setTabFormDirty} />
      </div>
      <EmployeeDetailActionBar data={data} tab={tab} tabFormDirty={tabFormDirty} />
    </section>
  );
}
