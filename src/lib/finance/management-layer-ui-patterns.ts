export const ML_BROWSE_COL_WIDTHS = {
  group: 200,
  module: 240,
  role: 160,
  note: 280,
} as const;

export const ML_BROWSE_COL_MIN_WIDTHS = {
  group: 120,
  module: 140,
  role: 100,
  note: 140,
} as const;

export { LIST_TABLE_CLASS as ML_BROWSE_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

export const ML_BROWSE_TABLE_ROW_CLASS =
  "group/ml hover:!bg-transparent [&>td]:transition-colors [&>td:not([rowspan])]:group-hover/ml:bg-muted/50 [&>td[rowspan]]:bg-card [&>td[rowspan]]:group-hover/ml:bg-card";

export const ML_BROWSE_GROUP_CELL_CLASS =
  "max-w-0 align-middle whitespace-normal break-words leading-snug text-sm font-medium";

export const ML_BROWSE_GROUP_VALUE_CLASS =
  "block max-w-full whitespace-normal break-words leading-snug text-sm font-medium";

export const ML_BROWSE_ROLE_CELL_CLASS = "max-w-0 overflow-hidden align-middle text-sm";

export const ML_BROWSE_NOTE_CELL_CLASS =
  "max-w-0 align-middle whitespace-normal break-words leading-snug text-sm text-muted-foreground";

export type ManagementLayerBrowseColumnId = keyof typeof ML_BROWSE_COL_WIDTHS;
