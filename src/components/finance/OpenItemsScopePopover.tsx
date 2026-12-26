"use client";

import type { ReactNode } from "react";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import type { OpenItemsPageQuery } from "@/lib/finance/open-items-query";
import type { OpenItemsSortMode } from "@/lib/finance/open-items-service";
import { OPEN_ITEMS_DUE_SOON_DAYS } from "@/lib/finance/open-items-service";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";

type Props = {
  query: OpenItemsPageQuery;
  filtersActive: boolean;
  onNavigate: (next: Partial<OpenItemsPageQuery>) => void;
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

export function OpenItemsScopePopover({
  query,
  filtersActive,
  onNavigate,
}: Props) {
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

        <p className="text-xs text-muted-foreground">{t("finance.openItems.filtersIntro")}</p>

        <div className="grid gap-3">
          <FilterGroup title={t("financeCentralSteering.filterGroupStock")}>
            <FilterField label={t("financeCentralSteering.filterAsOf")}>
              <DatePicker
                value={query.asOf ?? ""}
                onChange={(asOf) => onNavigate({ asOf: asOf || undefined })}
                className={formDialogControlClass}
                aria-label={t("financeCentralSteering.filterAsOf")}
                popoverPositionerClassName="z-[100]"
              />
            </FilterField>
            <FilterField label={t("financeOpenItems.filterDueSliceLabel")}>
              <NativeSelect
                value={query.dueSlice ?? ""}
                onChange={(e) =>
                  onNavigate({
                    dueSlice: (e.target.value || undefined) as OpenItemsPageQuery["dueSlice"],
                  })
                }
                className={formDialogControlClass}
              >
                <option value="">{t("financeOpenItems.dueSliceOptionAll")}</option>
                <option value="due_today">{t("financeOpenItems.dueSliceOptionDueToday")}</option>
                <option value="overdue">{t("financeOpenItems.dueSliceOptionOverdue")}</option>
                <option value="due_soon">
                  {t("financeOpenItems.dueSliceOptionDueSoon", {
                    days: String(OPEN_ITEMS_DUE_SOON_DAYS),
                  })}
                </option>
                <option value="not_due">{t("financeOpenItems.dueSliceOptionNotDue")}</option>
                <option value="no_due_date">{t("financeOpenItems.dueSliceOptionNoDueDate")}</option>
              </NativeSelect>
            </FilterField>
          </FilterGroup>

          <FilterGroup title={t("finance.openItems.filterGroupReceivables")}>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={Boolean(query.overdue)}
                onCheckedChange={(checked) => onNavigate({ overdue: checked ? true : undefined })}
              />
              {t("financeOpenItems.filterOverdueOnly")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={Boolean(query.dunning)}
                onCheckedChange={(checked) => onNavigate({ dunning: checked ? true : undefined })}
              />
              {t("financeOpenItems.filterDunningEligible")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={Boolean(query.legacyDunning)}
                onCheckedChange={(checked) =>
                  onNavigate({ legacyDunning: checked ? true : undefined })
                }
              />
              {t("financeOpenItems.filterLegacyDunningActive")}
            </label>
            <FilterField label={t("financeOpenItems.filterMinAmount")}>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={query.minAmount ?? ""}
                onChange={(e) => onNavigate({ minAmount: e.target.value || undefined })}
                placeholder="0"
                className={formDialogControlClass}
              />
            </FilterField>
          </FilterGroup>

          <FilterGroup title={t("finance.openItems.filterGroupList")}>
            <FilterField label={t("financeOpenItems.sortLabel")}>
              <NativeSelect
                value={query.sort ?? ""}
                onChange={(e) =>
                  onNavigate({
                    sort: (e.target.value || undefined) as OpenItemsSortMode | undefined,
                  })
                }
                className={formDialogControlClass}
              >
                <option value="">{t("financeOpenItems.sortPriority")}</option>
                <option value="oldest_due">{t("financeOpenItems.sortOldestDue")}</option>
                <option value="largest_open">{t("financeOpenItems.sortLargestOpen")}</option>
              </NativeSelect>
            </FilterField>
            {query.customer ? (
              <FilterField label={t("finance.openItems.filterCustomerActive")}>
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-xs">{query.customer}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 shrink-0 px-2 text-xs"
                    onClick={() => onNavigate({ customer: undefined })}
                  >
                    {t("calendar.clear")}
                  </Button>
                </div>
              </FilterField>
            ) : null}
          </FilterGroup>
        </div>

        <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
          {t("financeOpenItems.eligibilityFilterBridgeHint")}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("financeOpenItems.dueSoonWindowHint", { days: String(OPEN_ITEMS_DUE_SOON_DAYS) })}
        </p>
        <p className="text-xs text-muted-foreground">{t("financeOpenItems.sortHint")}</p>
      </PopoverContent>
    </Popover>
  );
}
