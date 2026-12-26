"use client";

import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { useT } from "@/i18n/useT";
import { employeeDetailTabFormId } from "@/lib/hr/employee-detail-href";
import type { EmployeeDetailTab } from "@/lib/hr/employee-detail-href";
import type { EmployeeDetailPayload } from "./[employeeId]/types";
import { deleteEmployee } from "./new/actions";

const BASE = "dashboard.personnel.hrCore.employees" as const;

type Props = {
  data: EmployeeDetailPayload;
  tab: EmployeeDetailTab;
  tabFormDirty: boolean;
};

export function EmployeeDetailActionBar({ data, tab, tabFormDirty }: Props) {
  const t = useT();
  const emp = data.employee;
  const fullName = `${emp.first_name} ${emp.last_name}`.trim();
  const activeTabFormId = employeeDetailTabFormId(tab);

  function handleDeleteSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (!confirm(t(`${BASE}.confirm.deleteEmployee`, { fullName }))) {
      event.preventDefault();
    }
  }

  return (
    <footer
      className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-4 py-3"
    >
      {data.canEdit && activeTabFormId ? (
        <Button
          type="submit"
          form={activeTabFormId}
          size="sm"
          variant="default"
          disabled={!tabFormDirty}
        >
          {t(`${BASE}.form.save`)}
        </Button>
      ) : null}
      <a
        href={`/dashboard/hr/hr-core-employees/${emp.id}/pdf`}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses({ variant: "outline", size: "sm" })}
      >
        {t(`${BASE}.form.pdfExport`)}
      </a>
      {data.canEdit ? (
        <form action={deleteEmployee} onSubmit={handleDeleteSubmit}>
          <input type="hidden" name="_employee_id" value={emp.id} />
          <Button
            variant="destructive"
            size="sm"
            className="border border-[var(--status-bad-border)] text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)]"
            type="submit"
          >
            {t(`${BASE}.form.deleteEmployee`)}
          </Button>
        </form>
      ) : null}
    </footer>
  );
}
