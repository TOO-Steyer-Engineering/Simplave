export const OI_BROWSE_COL_WIDTHS = {
  select: 56,
  document: 140,
  counterparty: 200,
  dueDate: 128,
  status: 120,
  aging: 112,
  priority: 104,
  legacyDunning: 140,
  openAmount: 120,
  action: 160,
} as const;

export const OI_BROWSE_COL_MIN_WIDTHS = {
  select: 56,
  document: 100,
  counterparty: 120,
  dueDate: 116,
  status: 96,
  aging: 96,
  priority: 88,
  legacyDunning: 100,
  openAmount: 96,
  action: 120,
} as const;

export { LIST_TABLE_CLASS as OI_BROWSE_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

export const OI_BROWSE_AMOUNT_CELL_CLASS = "max-w-0 overflow-hidden text-right align-middle";
export const OI_BROWSE_AMOUNT_VALUE_CLASS =
  "block w-full min-w-0 truncate text-right tabular-nums font-medium";

export const OI_BROWSE_TABLE_ROW_CLASS =
  "group/oi hover:!bg-transparent [&>td]:transition-colors [&>td]:group-hover/oi:bg-muted/50";

export type OpenItemsBrowseColumnId = keyof typeof OI_BROWSE_COL_WIDTHS;
