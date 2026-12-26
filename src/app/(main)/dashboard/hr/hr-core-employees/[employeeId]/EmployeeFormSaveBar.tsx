"use client";

import { Button } from "@/components/ui/button";

/** Gleiche Kante rechts oben in jedem Mitarbeiter-Stammdaten-Formular. */
export const EMPLOYEE_FORM_SAVE_BAR_CLASS =
  "sticky top-0 z-10 mb-2 flex justify-end bg-[var(--shell-card-bg)] pb-2";

export function EmployeeFormSaveBar({
  canEdit,
  label,
}: {
  canEdit: boolean;
  label: string;
}) {
  return (
    <div className={EMPLOYEE_FORM_SAVE_BAR_CLASS}>
      <Button variant="default" size="sm" disabled={!canEdit} type="submit">
        {label}
      </Button>
    </div>
  );
}
