export const DH_BROWSE_COL_WIDTHS = {
  section: 160,
  title: 220,
  description: 360,
  link: 120,
} as const;

export const DH_BROWSE_COL_MIN_WIDTHS = {
  section: 120,
  title: 140,
  description: 180,
  link: 96,
} as const;

export { LIST_TABLE_CLASS as DH_BROWSE_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

export const DH_BROWSE_SECTION_CELL_CLASS =
  "max-w-0 align-middle whitespace-normal break-words leading-snug text-sm font-medium";

export const DH_BROWSE_SECTION_VALUE_CLASS =
  "block max-w-full whitespace-normal break-words leading-snug text-sm font-medium";

export const DH_BROWSE_TABLE_ROW_CLASS =
  "group/dh hover:!bg-transparent [&>td]:transition-colors [&>td:not([rowspan])]:group-hover/dh:bg-muted/50 [&>td[rowspan]]:bg-card [&>td[rowspan]]:group-hover/dh:bg-card";

export type DocumentsHubBrowseColumnId = keyof typeof DH_BROWSE_COL_WIDTHS;
