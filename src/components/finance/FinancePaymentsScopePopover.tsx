"use client";

import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { DatePicker } from "@/components/ui/date-picker";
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

type Props = {
  dateFrom: string;
  dateTo: string;
  filtersActive: boolean;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
};

/**
 * „Filter & Zeitraum"-Popover für Zahlungen (Datumsbereich von/bis).
 * Referenzmuster: PlanBudgetScopePopover; Label-Key wird geteilt
 * (`finance.planBudget.filtersTitle` = „Filter & Zeitraum").
 */
export function FinancePaymentsScopePopover({
  dateFrom,
  dateTo,
  filtersActive,
  onDateFromChange,
  onDateToChange,
}: Props) {
  const t = useT();
  const title = t("finance.planBudget.filtersTitle");

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={title} filtersActive={filtersActive} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{title}</PopoverTitle>
        </PopoverHeader>

        <div className="grid gap-3">
          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("financePayments.filterDateFrom")}
            </span>
            <DatePicker
              value={dateFrom}
              onChange={onDateFromChange}
              className={formDialogControlClass}
            />
          </div>

          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("financePayments.filterDateTo")}
            </span>
            <DatePicker
              value={dateTo}
              onChange={onDateToChange}
              className={formDialogControlClass}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
