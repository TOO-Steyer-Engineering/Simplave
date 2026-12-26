import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

/** Spaltenbreiten Mitarbeiterliste (LIST_TABLE_AND_VIEW_MODAL_PATTERN). */
export const HR_EMPLOYEE_LIST_COL_CLASS = {
  bulk: "w-8",
  id: "w-[96px]",
  name: "w-[min(200px,16vw)]",
  job: "w-[min(140px,12vw)]",
  department: "w-[min(120px,10vw)]",
  location: "w-[min(120px,10vw)]",
  manager: "w-[min(140px,12vw)]",
  email: "w-[min(160px,14vw)]",
  status: "w-[84px] whitespace-nowrap",
  actions: "w-[min(120px,10vw)] whitespace-nowrap",
} as const;

export const HR_EMPLOYEE_LIST_COL_WIDTHS = {
  bulk: 32,
  id: 96,
  name: 200,
  job: 140,
  department: 120,
  location: 120,
  manager: 140,
  email: 160,
  status: 84,
  actions: 120,
} as const;

export const HR_EMPLOYEE_LIST_COL_MIN_WIDTHS = {
  bulk: 32,
  id: 64,
  name: 120,
  job: 96,
  department: 88,
  location: 88,
  manager: 96,
  email: 100,
  status: 72,
  actions: 96,
} as const;

export const HR_EMPLOYEE_LIST_TABLE_CLASS = LIST_TABLE_CLASS;
