"use client";

import type { ReactNode } from "react";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import type { EmployeePaymentRunListFilters } from "@/lib/finance/employee-payment-run-read-model";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";

type SelectOption = { value: string; label: string };

type Props = {
  filters: EmployeePaymentRunListFilters;
  filtersActive: boolean;
  employeeOptions: readonly SelectOption[];
  onNavigate: (next: Partial<EmployeePaymentRunListFilters>) => void;
};

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2 border-b border-border/60 pb-3 last:border-0 last:pb-0">
      <span className="text-[0.65rem] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </span>
      <div className="grid gap-2">{children}</div>
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={formDialogFieldStackClass}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function EmployeePaymentRunsScopePopover({
  filters,
  filtersActive,
  employeeOptions,
  onNavigate,
}: Props) {
  const t = useT();
  const scopeLabel = t("finance.fepr4.filtersTitle");

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={scopeLabel} filtersActive={filtersActive} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)] max-h-[min(70vh,32rem)] overflow-y-auto"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{scopeLabel}</PopoverTitle>
        </PopoverHeader>

        <p className="text-xs text-muted-foreground">{t("finance.fepr4.filtersHint")}</p>

        <div className="grid gap-3">
          <FilterGroup title={t("finance.fepr2.colPeriod")}>
            <FilterField label={t("finance.fepr4.filterCoveredFrom")}>
              <DatePicker
                value={filters.covered_from ?? ""}
                onChange={(v) => onNavigate({ covered_from: v || undefined })}
                className={formDialogControlClass}
                aria-label={t("finance.fepr4.filterCoveredFrom")}
                popoverPositionerClassName="z-[100]"
              />
            </FilterField>
            <FilterField label={t("finance.fepr4.filterCoveredTo")}>
              <DatePicker
                value={filters.covered_to ?? ""}
                onChange={(v) => onNavigate({ covered_to: v || undefined })}
                className={formDialogControlClass}
                aria-label={t("finance.fepr4.filterCoveredTo")}
                popoverPositionerClassName="z-[100]"
              />
            </FilterField>
          </FilterGroup>
          <FilterGroup title={t("finance.fepr4.filterPaymentFrom")}>
            <FilterField label={t("finance.fepr4.filterPaymentFrom")}>
              <DatePicker
                value={filters.payment_from ?? ""}
                onChange={(v) => onNavigate({ payment_from: v || undefined })}
                className={formDialogControlClass}
                aria-label={t("finance.fepr4.filterPaymentFrom")}
                popoverPositionerClassName="z-[100]"
              />
            </FilterField>
            <FilterField label={t("finance.fepr4.filterPaymentTo")}>
              <DatePicker
                value={filters.payment_to ?? ""}
                onChange={(v) => onNavigate({ payment_to: v || undefined })}
                className={formDialogControlClass}
                aria-label={t("finance.fepr4.filterPaymentTo")}
                popoverPositionerClassName="z-[100]"
              />
            </FilterField>
          </FilterGroup>
          <FilterGroup title={t("finance.fepr4.filterEmployee")}>
            <FilterField label={t("finance.fepr4.filterEmployee")}>
              <NativeSelect
                value={filters.employee_id ?? ""}
                onChange={(e) => onNavigate({ employee_id: e.target.value || undefined })}
                className={formDialogControlClass}
              >
                {employeeOptions.map((opt) => (
                  <option key={opt.value || "all"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>
          </FilterGroup>
        </div>
      </PopoverContent>
    </Popover>
  );
}
