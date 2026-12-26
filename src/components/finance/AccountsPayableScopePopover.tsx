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
import { useT } from "@/i18n/useT";
import type { AccountsPayablePageQuery } from "@/lib/finance/accounts-payable-page-query";
import type { AccountsPayableDueSlice } from "@/lib/finance/accounts-payable-types";
import { formDialogControlClass, formDialogFieldStackClass } from "@/lib/ui/dialog-form-patterns";
import { NativeSelect } from "@/components/ui/native-select";

type Props = {
  query: AccountsPayablePageQuery;
  filtersActive: boolean;
  onNavigate: (next: Partial<AccountsPayablePageQuery>) => void;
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

export function AccountsPayableScopePopover({ query, filtersActive, onNavigate }: Props) {
  const t = useT();
  const scopeLabel = t("finance.openItems.filtersTitle");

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

        <p className="text-xs text-muted-foreground">{t("financeAccountsPayable.operationsWorkflowHint")}</p>

        <div className="grid gap-3">
          <FilterGroup title={t("financeCentralSteering.filterGroupStock")}>
            <FilterField label={t("financeAccountsPayable.filterAsOf")}>
              <DatePicker
                value={query.asOf ?? ""}
                onChange={(asOf) => onNavigate({ asOf: asOf || undefined })}
                className={formDialogControlClass}
                aria-label={t("financeAccountsPayable.filterAsOf")}
                popoverPositionerClassName="z-[100]"
              />
            </FilterField>
            <FilterField label={t("financeOpenItems.filterDueSliceLabel")}>
              <NativeSelect
                value={query.apDueSlice ?? ""}
                onChange={(e) =>
                  onNavigate({
                    apDueSlice: (e.target.value || undefined) as AccountsPayableDueSlice | undefined,
                    apOpen: e.target.value ? true : query.apOpen,
                  })
                }
                className={formDialogControlClass}
              >
                <option value="">{t("financeOpenItems.dueSliceOptionAll")}</option>
                <option value="not_due">{t("financeAccountsPayable.kpiNotDue")}</option>
                <option value="due_today">{t("financeAccountsPayable.kpiDueToday")}</option>
                <option value="overdue">{t("financeAccountsPayable.kpiOverdue")}</option>
                <option value="no_due_date">{t("financeAccountsPayable.kpiNoDueDate")}</option>
              </NativeSelect>
            </FilterField>
          </FilterGroup>
        </div>

        <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
          {t("financeAccountsPayable.filterAsOfHint")}
        </p>
        <p className="text-xs text-muted-foreground">{t("financeAccountsPayable.boundaryHint")}</p>
      </PopoverContent>
    </Popover>
  );
}
