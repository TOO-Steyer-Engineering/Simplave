"use client";

import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { MonthPicker } from "@/components/ui/month-picker";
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
  monthFrom: string;
  monthTo: string;
  filtersActive: boolean;
  onMonthFromChange: (month: string) => void;
  onMonthToChange: (month: string) => void;
};

export function PortfolioTimelineScopePopover({
  monthFrom,
  monthTo,
  filtersActive,
  onMonthFromChange,
  onMonthToChange,
}: Props) {
  const t = useT();

  return (
    <Popover>
      <BrowseScopePopoverTrigger
        ariaLabel={t("projectPortfolio.timeline.filtersTitle")}
        filtersActive={filtersActive}
      />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{t("projectPortfolio.timeline.filtersTitle")}</PopoverTitle>
        </PopoverHeader>

        <div className="grid gap-3">
          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("projectPortfolio.timeline.monthFrom")}
            </span>
            <MonthPicker
              value={monthFrom}
              onChange={onMonthFromChange}
              className={formDialogControlClass}
            />
          </div>

          <div className={formDialogFieldStackClass}>
            <span className="text-xs font-medium text-muted-foreground">
              {t("projectPortfolio.timeline.monthTo")}
            </span>
            <MonthPicker
              value={monthTo}
              onChange={onMonthToChange}
              className={formDialogControlClass}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
