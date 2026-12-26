"use client";

import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/useT";

export type FinanceColumnSortProps = {
  sortActive?: boolean;
  sortOrder?: "asc" | "desc";
  onSortAsc?: () => void;
  onSortDesc?: () => void;
  onClearSort?: () => void;
};

export function FinanceDocumentStatusTableHeader({
  title,
  statusLabels,
  filterValue,
  onFilterChange,
  sortActive,
  sortOrder,
  onSortAsc,
  onSortDesc,
  onClearSort,
}: {
  title: string;
  statusLabels: Record<string, string>;
  filterValue: string;
  onFilterChange: (value: string) => void;
} & FinanceColumnSortProps) {
  const t = useT();
  const filterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
  ];

  return (
    <AppTableColumnHeader
      title={title}
      sortable={Boolean(onSortAsc)}
      sortActive={sortActive}
      sortOrder={sortOrder}
      onSortAsc={onSortAsc}
      onSortDesc={onSortDesc}
      onClearSort={onClearSort}
      filterValue={filterValue}
      filterActive={Boolean(filterValue)}
      filterOptions={filterOptions}
      onFilterChange={onFilterChange}
    />
  );
}

export function FinanceDocumentTextTableHeader({
  title,
  filterValue,
  onFilterChange,
  placeholder,
  sortActive,
  sortOrder,
  onSortAsc,
  onSortDesc,
  onClearSort,
}: {
  title: string;
  filterValue: string;
  onFilterChange: (value: string) => void;
  placeholder?: string;
} & FinanceColumnSortProps) {
  return (
    <AppTableColumnHeader
      title={title}
      sortable={Boolean(onSortAsc)}
      sortActive={sortActive}
      sortOrder={sortOrder}
      onSortAsc={onSortAsc}
      onSortDesc={onSortDesc}
      onClearSort={onClearSort}
      filterActive={Boolean(filterValue.trim())}
      filterPanel={
        <Input
          type="search"
          value={filterValue}
          onChange={(e) => onFilterChange(e.target.value)}
          className="h-8 text-xs"
          placeholder={placeholder ?? title}
          autoComplete="off"
        />
      }
      menuContentClassName="min-w-52"
    />
  );
}

/** @deprecated Alias — nutze FinanceDocumentTextTableHeader */
export function FinanceDocumentCustomerTableHeader({
  title,
  filterValue,
  onFilterChange,
  sortActive,
  sortOrder,
  onSortAsc,
  onSortDesc,
  onClearSort,
}: {
  title: string;
  filterValue: string;
  onFilterChange: (value: string) => void;
} & FinanceColumnSortProps) {
  return (
    <FinanceDocumentTextTableHeader
      title={title}
      filterValue={filterValue}
      onFilterChange={onFilterChange}
      sortActive={sortActive}
      sortOrder={sortOrder}
      onSortAsc={onSortAsc}
      onSortDesc={onSortDesc}
      onClearSort={onClearSort}
    />
  );
}

export function FinanceDocumentAmountRangeTableHeader({
  title,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
  sortActive,
  sortOrder,
  onSortAsc,
  onSortDesc,
  onClearSort,
}: {
  title: string;
  minValue: string;
  maxValue: string;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
} & FinanceColumnSortProps) {
  const t = useT();
  const active = Boolean(minValue.trim() || maxValue.trim());

  return (
    <AppTableColumnHeader
      title={title}
      sortable={Boolean(onSortAsc)}
      sortActive={sortActive}
      sortOrder={sortOrder}
      onSortAsc={onSortAsc}
      onSortDesc={onSortDesc}
      onClearSort={onClearSort}
      filterActive={active}
      filterPanel={
        <div className="space-y-2">
          <div className="space-y-1">
            <Label className="text-xs font-normal text-muted-foreground">{t("common.from")}</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={minValue}
              onChange={(e) => onMinChange(e.target.value)}
              className="h-8 text-xs"
              placeholder={t("finance.filterMinAmount")}
              autoComplete="off"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-normal text-muted-foreground">{t("common.to")}</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={maxValue}
              onChange={(e) => onMaxChange(e.target.value)}
              className="h-8 text-xs"
              placeholder={t("finance.filterMaxAmount")}
              autoComplete="off"
            />
          </div>
        </div>
      }
      menuContentClassName="min-w-52"
    />
  );
}

export function FinanceDocumentDateRangeTableHeader({
  title,
  fromValue,
  toValue,
  onFromChange,
  onToChange,
  sortActive,
  sortOrder,
  onSortAsc,
  onSortDesc,
  onClearSort,
}: {
  title: string;
  fromValue: string;
  toValue: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
} & FinanceColumnSortProps) {
  const t = useT();
  const active = Boolean(fromValue || toValue);

  return (
    <AppTableColumnHeader
      title={title}
      sortable={Boolean(onSortAsc)}
      sortActive={sortActive}
      sortOrder={sortOrder}
      onSortAsc={onSortAsc}
      onSortDesc={onSortDesc}
      onClearSort={onClearSort}
      filterActive={active}
      filterPanel={
        <div className="space-y-2">
          <div className="space-y-1">
            <Label className="text-xs font-normal text-muted-foreground">{t("common.from")}</Label>
            <DatePicker
              className="w-full [&_input]:h-8 [&_input]:text-xs"
              value={fromValue}
              onChange={onFromChange}
              aria-label={t("common.from")}
              popoverPositionerClassName="z-[110]"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-normal text-muted-foreground">{t("common.to")}</Label>
            <DatePicker
              className="w-full [&_input]:h-8 [&_input]:text-xs"
              value={toValue}
              onChange={onToChange}
              aria-label={t("common.to")}
              popoverPositionerClassName="z-[110]"
            />
          </div>
        </div>
      }
      menuContentClassName="min-w-52"
    />
  );
}

export function FinanceDocumentLevelTableHeader({
  title,
  levels,
  filterValue,
  onFilterChange,
  sortActive,
  sortOrder,
  onSortAsc,
  onSortDesc,
  onClearSort,
}: {
  title: string;
  levels: number[];
  filterValue: string;
  onFilterChange: (value: string) => void;
} & FinanceColumnSortProps) {
  const t = useT();
  const filterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...levels.map((level) => ({
      value: String(level),
      label: t("financeDunning.levelValue", { level }),
    })),
  ];

  return (
    <AppTableColumnHeader
      title={title}
      sortable={Boolean(onSortAsc)}
      sortActive={sortActive}
      sortOrder={sortOrder}
      onSortAsc={onSortAsc}
      onSortDesc={onSortDesc}
      onClearSort={onClearSort}
      filterValue={filterValue}
      filterActive={Boolean(filterValue)}
      filterOptions={filterOptions}
      onFilterChange={onFilterChange}
    />
  );
}

export function FinanceDocumentLabelTableHeader({ title }: { title: string }) {
  return (
    <span className="block truncate text-xs font-medium" title={title}>
      {title}
    </span>
  );
}
