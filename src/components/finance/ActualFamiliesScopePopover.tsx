"use client";

import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { MonthPicker } from "@/components/ui/month-picker";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";
import type { ActualFamiliesBrowseQuery } from "@/app/(main)/dashboard/finance/actual-families-comparison/_lib/actual-families-client-query";

type ScenarioOption = { value: string; label: string };
type SelectOption = { value: string; label: string };

type Props = {
  browseQuery: ActualFamiliesBrowseQuery;
  filtersActive: boolean;
  availableMonths: string[];
  scenarioFilterOptions: ScenarioOption[];
  legalEntityOptions: SelectOption[];
  projectFilterOptions: SelectOption[];
  vendors: SelectOption[];
  employees: SelectOption[];
  showVendorFilter?: boolean;
  showEmployeeFilter?: boolean;
  onNavigate: (next: Partial<ActualFamiliesBrowseQuery>) => void;
};

export function ActualFamiliesScopePopover({
  browseQuery,
  filtersActive,
  availableMonths,
  scenarioFilterOptions,
  legalEntityOptions,
  projectFilterOptions,
  vendors,
  employees,
  showVendorFilter = true,
  showEmployeeFilter = true,
  onNavigate,
}: Props) {
  const t = useT();

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={t("finance.actualFamiliesComparison.filtersTitle")} filtersActive={filtersActive} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{t("finance.actualFamiliesComparison.filtersTitle")}</PopoverTitle>
        </PopoverHeader>

        <div className="grid gap-3">
          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("finance.budgetVsActual.filterMonthFrom")}
            </span>
            <MonthPicker
              value={browseQuery.month}
              onChange={(month) =>
                onNavigate({
                  month,
                  monthTo: month > browseQuery.monthTo ? month : browseQuery.monthTo,
                })
              }
              availableMonths={availableMonths}
              className={formDialogControlClass}
            />
          </div>

          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("finance.budgetVsActual.filterMonthTo")}
            </span>
            <MonthPicker
              value={browseQuery.monthTo}
              onChange={(monthTo) =>
                onNavigate({
                  monthTo,
                  month: monthTo < browseQuery.month ? monthTo : browseQuery.month,
                })
              }
              availableMonths={availableMonths}
              className={formDialogControlClass}
            />
          </div>

          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("finance.budgetVsActual.filterLegalEntity")}
            </span>
            <NativeSelect
              value={browseQuery.legalEntityId}
              onChange={(e) => onNavigate({ legalEntityId: e.target.value })}
              className={formDialogControlClass}
            >
              {legalEntityOptions.map((opt) => (
                <option key={opt.value || "empty"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("finance.budgetVsActual.filterScenario")}
            </span>
            <NativeSelect
              value={browseQuery.scenarioId}
              onChange={(e) => onNavigate({ scenarioId: e.target.value })}
              className={formDialogControlClass}
            >
              {scenarioFilterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("finance.budgetVsActual.filterProject")}
            </span>
            <NativeSelect
              value={browseQuery.projectId}
              onChange={(e) => onNavigate({ projectId: e.target.value })}
              className={formDialogControlClass}
            >
              {projectFilterOptions.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </NativeSelect>
          </div>

          {showVendorFilter ? (
            <div className={formDialogFieldStackClass}>
              <span className="text-xs font-medium text-muted-foreground">
                {t("finance.budgetVsActual.filterVendorApOptional")}
              </span>
              <NativeSelect
                value={browseQuery.vendorId}
                onChange={(e) => onNavigate({ vendorId: e.target.value })}
                className={formDialogControlClass}
              >
                <option value="">{t("finance.budgetVsActual.optionalAllVendors")}</option>
                {vendors.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ) : null}

          {showEmployeeFilter ? (
            <div className={formDialogFieldStackClass}>
              <span className="text-xs font-medium text-muted-foreground">
                {t("finance.budgetVsActual.filterEmployeeFeprOptional")}
              </span>
              <NativeSelect
                value={browseQuery.employeeId}
                onChange={(e) => onNavigate({ employeeId: e.target.value })}
                className={formDialogControlClass}
              >
                <option value="">{t("finance.budgetVsActual.optionalAllEmployees")}</option>
                {employees.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
