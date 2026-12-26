"use client";

import type { ReactNode } from "react";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import type { AccountsPayableStatus } from "@/lib/finance/accounts-payable-types";
import type { ApLiabilitiesSteeringQuery } from "@/lib/finance/ap-liabilities-steering-query";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";

type SelectOption = { value: string; label: string };

type Props = {
  query: ApLiabilitiesSteeringQuery;
  filtersActive: boolean;
  vendorFilterOptions: readonly SelectOption[];
  legalEntityFilterOptions: readonly SelectOption[];
  apStatusFilterOptions: readonly SelectOption[];
  onNavigate: (next: Partial<ApLiabilitiesSteeringQuery>) => void;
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

export function ApLiabilitiesSteeringScopePopover({
  query,
  filtersActive,
  vendorFilterOptions,
  legalEntityFilterOptions,
  apStatusFilterOptions,
  onNavigate,
}: Props) {
  const t = useT();
  const scopeLabel = t("financeApLiabilitiesSteering.filtersTitle");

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

        <p className="text-xs text-muted-foreground">{t("financeApLiabilitiesSteering.stockVsProcessHint")}</p>

        <div className="grid gap-3">
          <FilterGroup title={t("financeCentralSteering.filterGroupStock")}>
            <FilterField label={t("financeApLiabilitiesSteering.filterAsOf")}>
              <DatePicker
                value={query.asOf}
                onChange={(asOf) => onNavigate({ asOf: asOf || query.asOf })}
                className={formDialogControlClass}
                aria-label={t("financeApLiabilitiesSteering.filterAsOf")}
                popoverPositionerClassName="z-[100]"
              />
            </FilterField>
            <FilterField label={t("financeApLiabilitiesSteering.filterApStatus")}>
              <NativeSelect
                value={query.apStatus ?? ""}
                onChange={(e) =>
                  onNavigate({
                    apStatus: (e.target.value || undefined) as AccountsPayableStatus | undefined,
                  })
                }
                className={formDialogControlClass}
              >
                {apStatusFilterOptions.map((opt) => (
                  <option key={opt.value || "all"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>
          </FilterGroup>

          <FilterGroup title={t("financeCentralSteering.filterGroupMovement")}>
            <FilterField label={t("financeApLiabilitiesSteering.filterProcFrom")}>
              <DatePicker
                value={query.processFrom}
                onChange={(processFrom) => onNavigate({ processFrom: processFrom || query.processFrom })}
                className={formDialogControlClass}
                aria-label={t("financeApLiabilitiesSteering.filterProcFrom")}
                popoverPositionerClassName="z-[100]"
              />
            </FilterField>
            <FilterField label={t("financeApLiabilitiesSteering.filterProcTo")}>
              <DatePicker
                value={query.processTo}
                onChange={(processTo) => onNavigate({ processTo: processTo || query.processTo })}
                className={formDialogControlClass}
                aria-label={t("financeApLiabilitiesSteering.filterProcTo")}
                popoverPositionerClassName="z-[100]"
              />
            </FilterField>
          </FilterGroup>

          <FilterGroup title={t("financeCentralSteering.filterGroupContext")}>
            <FilterField label={t("financeApLiabilitiesSteering.filterVendor")}>
              <NativeSelect
                value={query.vendorId ?? ""}
                onChange={(e) => onNavigate({ vendorId: e.target.value || undefined })}
                className={formDialogControlClass}
              >
                {vendorFilterOptions.map((opt) => (
                  <option key={opt.value || "all"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>
            <FilterField label={t("financeApLiabilitiesSteering.filterLegalEntity")}>
              <NativeSelect
                value={query.legalEntityId ?? ""}
                onChange={(e) => onNavigate({ legalEntityId: e.target.value || undefined })}
                className={formDialogControlClass}
              >
                {legalEntityFilterOptions.map((opt) => (
                  <option key={opt.value || "all"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>
          </FilterGroup>
        </div>

        <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
          {t("financeApLiabilitiesSteering.footerScope")}
        </p>
      </PopoverContent>
    </Popover>
  );
}
