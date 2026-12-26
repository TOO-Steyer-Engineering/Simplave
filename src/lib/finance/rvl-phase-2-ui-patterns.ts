export const RVL_BROWSE_COL_WIDTHS = {
  section: 220,
  metric: 220,
  receivables: 160,
  liabilities: 160,
  count: 96,
} as const;

export const RVL_BROWSE_COL_MIN_WIDTHS = {
  section: 140,
  metric: 120,
  receivables: 100,
  liabilities: 100,
  count: 72,
} as const;

export { LIST_TABLE_CLASS as RVL_BROWSE_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

export const RVL_BROWSE_AMOUNT_CELL_CLASS = "max-w-0 overflow-hidden text-right align-middle";
export const RVL_BROWSE_COUNT_CELL_CLASS = "max-w-0 overflow-hidden text-center align-middle";
export const RVL_BROWSE_AMOUNT_VALUE_CLASS =
  "block w-full min-w-0 truncate text-right tabular-nums";
export const RVL_BROWSE_COUNT_VALUE_CLASS = "min-w-0 truncate tabular-nums text-xs text-muted-foreground";
export const RVL_BROWSE_WARNING_AMOUNT_CLASS = "text-[var(--status-warn-fg)]";

export const RVL_EMPTY_AMOUNT_LABEL = "—";

export const RVL_BROWSE_SECTION_CELL_CLASS =
  "max-w-0 align-middle whitespace-normal break-words leading-snug text-sm font-medium";

export const RVL_BROWSE_SECTION_VALUE_CLASS =
  "block max-w-full whitespace-normal break-words leading-snug text-sm font-medium";

export const RVL_BROWSE_TABLE_ROW_CLASS =
  "group/rvl hover:!bg-transparent [&>td]:transition-colors [&>td:not([rowspan])]:group-hover/rvl:bg-muted/50 [&>td[rowspan]]:bg-card [&>td[rowspan]]:group-hover/rvl:bg-card";

export type RvlPhase2BrowseColumnId = keyof typeof RVL_BROWSE_COL_WIDTHS;
