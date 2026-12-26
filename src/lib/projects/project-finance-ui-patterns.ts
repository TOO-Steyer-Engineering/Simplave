import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

/** Feste Spaltenbreiten für Projekt-Finanz-Rechnungsliste. */
export const PROJECT_FINANCE_INVOICE_LIST_TABLE_CLASS = LIST_TABLE_CLASS;

export const PROJECT_FINANCE_INVOICE_LIST_COL_CLASS = {
  number: "w-[120px]",
  customer: "w-[min(200px,16vw)]",
  amount: "w-[110px] whitespace-nowrap text-right",
  due: "w-[96px] whitespace-nowrap",
  status: "w-[84px] whitespace-nowrap",
  approval: "w-[100px] whitespace-nowrap",
  actions: "w-[100px]",
} as const;

export const PROJECT_FINANCE_INVOICE_LIST_COL_WIDTHS = {
  number: 120,
  customer: 200,
  amount: 110,
  due: 96,
  status: 84,
  approval: 100,
  actions: 100,
} as const;

export const PROJECT_FINANCE_INVOICE_LIST_COL_MIN_WIDTHS = {
  number: 80,
  customer: 120,
  amount: 80,
  due: 80,
  status: 72,
  approval: 72,
  actions: 88,
} as const;
