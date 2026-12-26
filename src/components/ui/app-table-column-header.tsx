"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronsUpDown,
  ListFilter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";

export type TableSortOrder = "asc" | "desc";

export function TableColumnSortIcon({
  active,
  order,
  className,
}: {
  active?: boolean;
  order?: TableSortOrder;
  className?: string;
}) {
  if (!active) {
    return <ChevronsUpDown className={cn("size-3.5 opacity-50", className)} aria-hidden />;
  }
  if (order === "asc") {
    return <ArrowUp className={cn("size-3.5", className)} aria-hidden />;
  }
  return <ArrowDown className={cn("size-3.5", className)} aria-hidden />;
}

type FilterOption = {
  value: string;
  label: string;
  leading?: React.ReactNode;
  count?: number;
};

type AppTableColumnHeaderProps = {
  title: string;
  className?: string;
  sortable?: boolean;
  sortActive?: boolean;
  sortOrder?: TableSortOrder;
  onSortAsc?: () => void;
  onSortDesc?: () => void;
  onClearSort?: () => void;
  filterOptions?: FilterOption[];
  filterValue?: string;
  onFilterChange?: (value: string) => void;
  filterActive?: boolean;
  filterPanel?: React.ReactNode;
  menuContentClassName?: string;
};

/**
 * Shadcn-Data-Table-Style: Ghost-Trigger + Dropdown (Sortierung, optional Filter).
 * Für Server-Listen mit AppTable — kein TanStack erforderlich.
 */
export function AppTableColumnHeader({
  title,
  className,
  sortable = true,
  sortActive = false,
  sortOrder = "asc",
  onSortAsc,
  onSortDesc,
  onClearSort,
  filterOptions,
  filterValue,
  onFilterChange,
  filterActive = false,
  filterPanel,
  menuContentClassName,
}: AppTableColumnHeaderProps) {
  const t = useT();
  const isMobile = useIsMobile();
  const hasFilterMenu =
    !isMobile &&
    ((filterOptions != null && onFilterChange != null) || filterPanel != null);
  const showFilterDot = filterActive || (filterValue != null && filterValue !== "");

  const hasFilterOptions = filterOptions != null && onFilterChange != null;
  const filterMenuWidthClass =
    hasFilterOptions
      ? "w-max min-w-[max(12rem,var(--anchor-width))] max-w-[min(32rem,calc(100vw-1.5rem))]"
      : "w-auto min-w-40";

  if (!sortable && !hasFilterMenu) {
    return (
      <span className={cn("block truncate text-xs font-medium", className)} title={title}>
        {title}
      </span>
    );
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-0.5", className)}>
      <DropdownMenu modal={hasFilterMenu ? false : undefined}>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 max-w-full shrink px-1 text-xs font-medium leading-none data-popup-open:bg-accent"
            />
          }
        >
          <span className="truncate" title={title}>{title}</span>
          {sortable ? (
            <TableColumnSortIcon active={sortActive} order={sortOrder} />
          ) : (
            <ListFilter
              className={cn("size-3.5", !showFilterDot && "opacity-50")}
              aria-hidden
            />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className={cn(filterMenuWidthClass, menuContentClassName)}
          positionerClassName={cn("z-[100]", filterMenuWidthClass)}
        >
          {hasFilterMenu ? (
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs">{t("common.filter")}</DropdownMenuLabel>
              {filterPanel ? (
                <div
                  className="px-1.5 py-1"
                  onPointerDown={(e) => e.preventDefault()}
                >
                  {filterPanel}
                </div>
              ) : null}
              {filterOptions != null && onFilterChange != null ? (
                <div className="max-h-48 overflow-y-auto overscroll-contain">
                  {filterOptions.map((opt) => (
                    <DropdownMenuItem
                      key={opt.value || "__all__"}
                      className="items-start whitespace-normal"
                      onClick={() => onFilterChange(opt.value)}
                    >
                      <Check
                        className={cn(
                          "mt-0.5 size-4 shrink-0",
                          filterValue === opt.value ? "opacity-100" : "opacity-0",
                        )}
                        aria-hidden
                      />
                      {opt.leading ? (
                        <span className="mt-0.5 flex shrink-0 items-center">{opt.leading}</span>
                      ) : null}
                      <span className="min-w-0 flex-1 leading-snug">{opt.label}</span>
                      {opt.count != null ? (
                        <span className="ml-auto tabular-nums text-muted-foreground">
                          {opt.count}
                        </span>
                      ) : null}
                    </DropdownMenuItem>
                  ))}
                </div>
              ) : null}
            </DropdownMenuGroup>
          ) : null}
          {hasFilterMenu && sortable ? <DropdownMenuSeparator /> : null}
          {sortable ? (
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs">
                {t("projects.list.sortLabel")}
              </DropdownMenuLabel>
              <DropdownMenuItem onClick={onSortAsc}>
                <ArrowUp className="size-4" aria-hidden />
                {t("common.tableSortAsc")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onSortDesc}>
                <ArrowDown className="size-4" aria-hidden />
                {t("common.tableSortDesc")}
              </DropdownMenuItem>
              {sortActive && onClearSort ? (
                <DropdownMenuItem onClick={onClearSort}>
                  {t("common.tableClearSort")}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuGroup>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {showFilterDot && sortable ? (
        <span
          className="size-1.5 shrink-0 rounded-full bg-primary"
          aria-hidden
        />
      ) : null}
    </div>
  );
}
