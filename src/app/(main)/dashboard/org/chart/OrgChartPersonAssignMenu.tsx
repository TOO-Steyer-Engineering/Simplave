"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { appToast } from "@/lib/ui/app-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { updateEmployeeDepartment } from "./_actions/org-chart-departments";
import { listDepartmentsForSelect } from "./_lib/org-chart-tree";
import {
  ORG_CHART_NO_DEPARTMENT_ID,
  type OrgChartDepartment,
  type OrgChartPerson,
} from "./_lib/org-chart-types";

const triggerClass =
  "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

type Props = {
  person: OrgChartPerson;
  departments: OrgChartDepartment[];
};

export function OrgChartPersonAssignMenu({ person, departments }: Props) {
  const t = useT();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const options = listDepartmentsForSelect(departments);
  const current = person.departmentId ?? ORG_CHART_NO_DEPARTMENT_ID;

  function assign(value: string) {
    if (value === current || isPending) return;
    startTransition(async () => {
      const result = await updateEmployeeDepartment({
        employeeId: person.id,
        departmentId: value === ORG_CHART_NO_DEPARTMENT_ID ? null : value,
      });
      if (!result.ok) {
        appToast.error(t("orgChart.toast.error"));
        return;
      }
      appToast.success(t("orgChart.toast.personSaved"));
      router.refresh();
    });
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        openOnHover
        delay={180}
        closeDelay={200}
        disabled={isPending}
        aria-label={t("orgChart.editPerson")}
        title={t("orgChart.editPerson")}
        render={<button type="button" className={triggerClass} />}
      >
        <Pencil className="size-3.5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="bottom" className="w-56 max-w-[min(18rem,calc(100vw-2rem))]">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("orgChart.dialog.personTitle")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={current} onValueChange={assign}>
            <DropdownMenuRadioItem value={ORG_CHART_NO_DEPARTMENT_ID} disabled={isPending}>
              {t("orgChart.dialog.personDepartmentNone")}
            </DropdownMenuRadioItem>
            {options.map((option) => (
              <DropdownMenuRadioItem
                key={option.id}
                value={option.id}
                disabled={isPending}
                className={cn(option.depth > 0 && "pl-1.5")}
                style={option.depth > 0 ? { paddingLeft: `${0.375 + option.depth * 0.75}rem` } : undefined}
              >
                {option.name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
