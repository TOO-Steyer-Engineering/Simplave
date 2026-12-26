/** Kanonisches Layout für Listen-Filter (Referenz: ProjectsListFilters). */

export const LIST_TABLE_PAGE_CLASS = "space-y-4";

export const LIST_TABLE_FILTERS_BAR_CLASS = "flex flex-wrap items-end gap-3";

export const LIST_TABLE_FILTER_LABEL_CLASS = "text-xs font-normal text-muted-foreground";

export const LIST_TABLE_FILTER_CONTROL_GAP_CLASS = "mt-0.5";

export const LIST_TABLE_SEARCH_WIDTH_CLASS = "w-[14rem]";

export const LIST_TABLE_SELECT_NARROW_WIDTH_CLASS = "min-w-[9rem]";

export const LIST_TABLE_SELECT_WIDTH_CLASS = "min-w-[10rem]";

export const LIST_TABLE_DATE_WIDTH_CLASS = "min-w-[14rem] w-[14rem]";

export const LIST_TABLE_COUNT_FOOTER_CLASS =
  "browse-count-footer flex shrink-0 items-center justify-between gap-2 py-2 text-xs leading-snug text-[var(--shell-text-muted)]";

export function listTableSelectTriggerClass(width: "narrow" | "default" = "default"): string {
  const widthClass =
    width === "narrow" ? LIST_TABLE_SELECT_NARROW_WIDTH_CLASS : LIST_TABLE_SELECT_WIDTH_CLASS;
  return `${LIST_TABLE_FILTER_CONTROL_GAP_CLASS} ${widthClass}`;
}

export function listTableDateInputClass(): string {
  return `${LIST_TABLE_FILTER_CONTROL_GAP_CLASS} ${LIST_TABLE_DATE_WIDTH_CLASS}`;
}
