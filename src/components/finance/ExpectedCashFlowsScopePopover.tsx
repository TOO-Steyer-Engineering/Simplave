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
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import type {
  EcfSectionFilterKey,
  EcfTierFilterKey,
} from "@/lib/finance/expected-cash-flows-filter-options";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";

type SelectOption = { value: string; label: string };

type Props = {
  query: CentralSteeringQuery;
  filtersActive: boolean;
  sectionFilter: EcfSectionFilterKey;
  tierFilter: EcfTierFilterKey;
  sectionFilterOptions: readonly SelectOption[];
  tierFilterOptions: readonly SelectOption[];
  customerFilterOptions: readonly SelectOption[];
  vendorFilterOptions: readonly SelectOption[];
  legalEntityFilterOptions: readonly SelectOption[];
  apStatusFilterOptions: readonly SelectOption[];
  onNavigate: (next: Partial<CentralSteeringQuery>) => void;
  onSectionFilterChange: (value: EcfSectionFilterKey) => void;
  onTierFilterChange: (value: EcfTierFilterKey) => void;
};

function FilterGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2 border-b border-border/60 pb-3 last:border-0 last:pb-0">
      <span className="text-[0.65rem] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </span>
      <div className="grid gap-2">{children}</div>
    </div>
  );
}

function FilterField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={formDialogFieldStackClass}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function ExpectedCashFlowsScopePopover({
  query,
  filtersActive,
  sectionFilter,
  tierFilter,
  sectionFilterOptions,
  tierFilterOptions,
  customerFilterOptions,
  vendorFilterOptions,
  legalEntityFilterOptions,
  apStatusFilterOptions,
  onNavigate,
  onSectionFilterChange,
  onTierFilterChange,
}: Props) {
  const t = useT();
  const scopeLabel = t("finance.expectedCashFlows.filtersTitle");

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={scopeLabel} filtersActive={filtersActive} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{scopeLabel}</PopoverTitle>
        </PopoverHeader>

        <p className="text-xs text-muted-foreground">{t("finance.expectedCashFlows.filtersIntro")}</p>

        <div className="grid gap-3">
          <FilterGroup title={t("finance.expectedCashFlows.colSection")}>
            <FilterField label={t("finance.expectedCashFlows.colSection")}>
              <NativeSelect
                value={sectionFilter}
                onChange={(e) =>
                  onSectionFilterChange(e.target.value as EcfSectionFilterKey)
                }
                className={formDialogControlClass}
              >
                {sectionFilterOptions.map((opt) => (
                  <option key={opt.value || "all"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>
            <FilterField label={t("financeCentralSteering.filterAsOf")}>
              <DatePicker
                value={query.asOf}
                onChange={(asOf) => onNavigate({ asOf })}
                className={formDialogControlClass}
                aria-label={t("financeCentralSteering.filterAsOf")}
              />
            </FilterField>
          </FilterGroup>

          <FilterGroup title={t("finance.expectedCashFlows.colTier")}>
            <FilterField label={t("finance.expectedCashFlows.colTier")}>
              <NativeSelect
                value={tierFilter}
                onChange={(e) => onTierFilterChange(e.target.value as EcfTierFilterKey)}
                className={formDialogControlClass}
              >
                {tierFilterOptions.map((opt) => (
                  <option key={opt.value || "all"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>
            <FilterField label={t("financeCentralSteering.filterLegalEntity")}>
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

          <FilterGroup title={t("finance.expectedCashFlows.colMetric")}>
            <FilterField label={t("financeCentralSteering.filterCustomer")}>
              <NativeSelect
                value={query.customerId ?? ""}
                onChange={(e) => onNavigate({ customerId: e.target.value || undefined })}
                className={formDialogControlClass}
              >
                {customerFilterOptions.map((opt) => (
                  <option key={opt.value || "all"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>
          </FilterGroup>

          <FilterGroup title={t("finance.expectedCashFlows.colAmount")}>
            <FilterField label={t("financeCentralSteering.filterProcFrom")}>
              <DatePicker
                value={query.processFrom}
                onChange={(processFrom) => onNavigate({ processFrom })}
                className={formDialogControlClass}
                aria-label={t("financeCentralSteering.filterProcFrom")}
              />
            </FilterField>
          </FilterGroup>

          <FilterGroup title={t("finance.expectedCashFlows.colCount")}>
            <FilterField label={t("financeCentralSteering.filterProcTo")}>
              <DatePicker
                value={query.processTo}
                onChange={(processTo) => onNavigate({ processTo })}
                className={formDialogControlClass}
                aria-label={t("financeCentralSteering.filterProcTo")}
              />
            </FilterField>
          </FilterGroup>

          <FilterGroup title={t("finance.expectedCashFlows.colDrill")}>
            <FilterField label={t("financeCentralSteering.filterVendor")}>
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
            <FilterField label={t("financeCentralSteering.filterApStatus")}>
              <NativeSelect
                value={query.apStatus ?? ""}
                onChange={(e) =>
                  onNavigate({
                    apStatus: (e.target.value || undefined) as typeof query.apStatus | undefined,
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
        </div>

        <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
          {t("finance.expectedCashFlows.filtersQueryCoherenceHint")}
        </p>
      </PopoverContent>
    </Popover>
  );
}
