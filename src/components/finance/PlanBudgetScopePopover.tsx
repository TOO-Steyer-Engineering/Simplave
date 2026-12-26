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
  PLAN_BUDGET_BVA_MODE_VALUES,
  type PlanBudgetBvaMode,
} from "@/lib/finance/plan-budget-ui-patterns";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";

type Props = {
  monthFrom: string;
  monthTo: string;
  bvaMode: PlanBudgetBvaMode | "";
  bvaModeLabels: Record<string, string>;
  filtersActive: boolean;
  availableMonths: string[];
  onMonthFromChange: (month: string) => void;
  onMonthToChange: (month: string) => void;
  onBvaModeChange: (mode: PlanBudgetBvaMode | "") => void;
};

export function PlanBudgetScopePopover({
  monthFrom,
  monthTo,
  bvaMode,
  bvaModeLabels,
  filtersActive,
  availableMonths,
  onMonthFromChange,
  onMonthToChange,
  onBvaModeChange,
}: Props) {
  const t = useT();
  const currentLabel = bvaModeLabels[bvaMode || "invoice"] ?? t("finance.planBudget.bvaModeFilterLabel");

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={t("finance.planBudget.filtersTitle")} filtersActive={filtersActive} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{t("finance.planBudget.filtersTitle")}</PopoverTitle>
        </PopoverHeader>

        <div className="grid gap-3">
          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("finance.planBudget.filterMonthFrom")}
            </span>
            <MonthPicker
              value={monthFrom}
              onChange={onMonthFromChange}
              availableMonths={availableMonths}
              className={formDialogControlClass}
            />
          </div>

          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("finance.planBudget.filterMonthTo")}
            </span>
            <MonthPicker
              value={monthTo}
              onChange={onMonthToChange}
              availableMonths={availableMonths}
              className={formDialogControlClass}
            />
          </div>

          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("finance.budgetVsActual.actualModeLegend")}
            </span>
            <NativeSelect
              value={bvaMode || "invoice"}
              onChange={(e) =>
                onBvaModeChange((e.target.value as PlanBudgetBvaMode) || "invoice")
              }
              className={formDialogControlClass}
            >
              {PLAN_BUDGET_BVA_MODE_VALUES.map((mode) => (
                <option key={mode} value={mode}>
                  {bvaModeLabels[mode] ?? mode}
                </option>
              ))}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">{currentLabel}</p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
