export const RR_BROWSE_COL_WIDTHS = {
  section: 220,
  metric: 240,
  count: 96,
  amount: 140,
  drill: 200,
} as const;

export const RR_BROWSE_COL_MIN_WIDTHS = {
  section: 140,
  metric: 140,
  count: 72,
  amount: 100,
  drill: 120,
} as const;

export { LIST_TABLE_CLASS as RR_BROWSE_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

export const RR_BROWSE_AMOUNT_CELL_CLASS = "max-w-0 overflow-hidden text-right align-middle";
export const RR_BROWSE_COUNT_CELL_CLASS = "max-w-0 overflow-hidden text-center align-middle";
export const RR_BROWSE_AMOUNT_VALUE_CLASS =
  "block w-full min-w-0 truncate text-right tabular-nums";
export const RR_BROWSE_COUNT_VALUE_CLASS = "min-w-0 truncate tabular-nums";
export const RR_BROWSE_WARNING_AMOUNT_CLASS = "text-[var(--status-warn-fg)]";

export const RR_EMPTY_AMOUNT_LABEL = "—";

export const RR_BROWSE_SECTION_CELL_CLASS =
  "max-w-0 align-middle whitespace-normal break-words leading-snug text-sm font-medium";

export const RR_BROWSE_SECTION_VALUE_CLASS =
  "block max-w-full whitespace-normal break-words leading-snug text-sm font-medium";

export const RR_BROWSE_TABLE_ROW_CLASS =
  "group/rr hover:!bg-transparent [&>td]:transition-colors [&>td:not([rowspan])]:group-hover/rr:bg-muted/50 [&>td[rowspan]]:bg-card [&>td[rowspan]]:group-hover/rr:bg-card";

export type ReceivablesReportingBrowseColumnId = keyof typeof RR_BROWSE_COL_WIDTHS;
