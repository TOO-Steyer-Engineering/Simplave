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
import { BVA_ACTUAL_MODE_PARAMS } from "@/lib/finance/budget-vs-actual-ui-patterns";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";
import type { BudgetVsActualBrowseQuery } from "@/app/(main)/dashboard/finance/budget-vs-actual/_lib/budget-vs-actual-client-query";

type ScenarioOption = { value: string; label: string };
type SelectOption = { value: string; label: string };

type Props = {
  browseQuery: BudgetVsActualBrowseQuery;
  filtersActive: boolean;
  actualModeLabels: Record<string, string>;
  availableMonths: string[];
  scenarioFilterOptions: ScenarioOption[];
  legalEntityOptions: SelectOption[];
  projectFilterOptions: SelectOption[];
  vendors: SelectOption[];
  employees: SelectOption[];
  isVendorApMode: boolean;
  isFeprMode: boolean;
  showVendorFilter?: boolean;
  showEmployeeFilter?: boolean;
  onNavigate: (next: Partial<BudgetVsActualBrowseQuery>) => void;
};

export function BudgetVsActualScopePopover({
  browseQuery,
  filtersActive,
  actualModeLabels,
  availableMonths,
  scenarioFilterOptions,
  legalEntityOptions,
  projectFilterOptions,
  vendors,
  employees,
  isVendorApMode,
  isFeprMode,
  showVendorFilter,
  showEmployeeFilter,
  onNavigate,
}: Props) {
  const t = useT();

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={t("finance.budgetVsActual.filtersTitle")} filtersActive={filtersActive} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{t("finance.budgetVsActual.filtersTitle")}</PopoverTitle>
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
              {t("finance.budgetVsActual.actualModeLegend")}
            </span>
            <NativeSelect
              value={browseQuery.actualMode}
              onChange={(e) =>
                onNavigate({
                  actualMode: e.target.value as BudgetVsActualBrowseQuery["actualMode"],
                  vendorId: e.target.value === "ap" ? browseQuery.vendorId : "",
                  employeeId: e.target.value === "fepr" ? browseQuery.employeeId : "",
                })
              }
              className={formDialogControlClass}
            >
              {BVA_ACTUAL_MODE_PARAMS.map((mode) => (
                <option key={mode} value={mode}>
                  {actualModeLabels[mode]}
                </option>
              ))}
            </NativeSelect>
            {browseQuery.actualMode === "cash" ? (
              <p className="text-xs text-muted-foreground">
                {t("finance.budgetVsActual.modeHintCash")}
              </p>
            ) : browseQuery.actualMode === "ap" ? (
              <p className="text-xs text-muted-foreground">
                {t("finance.budgetVsActual.modeHintVendorAp")}
              </p>
            ) : browseQuery.actualMode === "fepr" ? (
              <p className="text-xs text-muted-foreground">
                {t("finance.budgetVsActual.modeHintFepr")}
              </p>
            ) : null}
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

          {isVendorApMode && (showVendorFilter ?? vendors.length > 0) ? (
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

          {isFeprMode && (showEmployeeFilter ?? employees.length > 0) ? (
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
