import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

/** Spaltenbreiten Finanz-Sites & Standort-Zuordnung (LIST_TABLE_AND_VIEW_MODAL_PATTERN). */
export const FINANCE_SITES_LIST_TABLE_CLASS = LIST_TABLE_CLASS;

export const FINANCE_SITES_LIST_COL_WIDTHS = {
  code: 96,
  name: 200,
  location: 280,
  actions: 96,
} as const;

export const FINANCE_SITES_LIST_COL_MIN_WIDTHS = {
  code: 80,
  name: 120,
  location: 160,
  actions: 88,
} as const;
