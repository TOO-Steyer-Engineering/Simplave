import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

/** Spaltenbreiten Payroll-Listen. */
export const PAYROLL_PERIOD_LIST_COL_CLASS = {
  id: "w-[96px]",
  name: "w-[min(180px,14vw)]",
  status: "w-[100px] whitespace-nowrap",
  cutoff: "w-[108px] whitespace-nowrap",
  actions: "w-[min(220px,18vw)]",
} as const;

export const PAYROLL_PERIOD_LIST_COL_WIDTHS = {
  id: 96,
  name: 180,
  status: 100,
  cutoff: 108,
  actions: 220,
} as const;

export const PAYROLL_EXPORT_RUN_COL_WIDTHS = {
  period: 120,
  target: 160,
  status: 96,
  employees: 72,
  rows: 72,
  amount: 100,
  created: 108,
  download: 120,
} as const;

export const PAYROLL_ALLOWANCE_LIST_COL_WIDTHS = {
  employee: 180,
  type: 100,
  label: 160,
  amount: 96,
  taxable: 72,
  sv: 72,
} as const;

export const PAYROLL_PERIOD_EMPLOYEE_COL_WIDTHS = {
  employee: 200,
  status: 100,
  rows: 72,
  actions: 148,
} as const;

export const PAYROLL_INPUT_LINE_COL_WIDTHS = {
  type: 100,
  code: 96,
  quantity: 72,
  unit: 72,
  amount: 96,
  note: 140,
  actions: 72,
} as const;

export const PAYROLL_EXPORT_RUN_COL_CLASS = {
  period: "w-[min(120px,10vw)]",
  target: "w-[min(160px,14vw)]",
  status: "w-[96px]",
  employees: "w-[72px] text-right",
  rows: "w-[72px] text-right",
  amount: "w-[100px] text-right",
  created: "w-[108px] whitespace-nowrap",
  download: "w-[120px]",
} as const;

export const PAYROLL_ALLOWANCE_LIST_COL_CLASS = {
  employee: "w-[min(180px,14vw)]",
  type: "w-[100px]",
  label: "w-[min(160px,14vw)]",
  amount: "w-[96px] text-right",
  taxable: "w-[72px] text-center",
  sv: "w-[72px] text-center",
} as const;

export const PAYROLL_PERIOD_EMPLOYEE_COL_CLASS = {
  employee: "w-[min(200px,16vw)]",
  status: "w-[100px] whitespace-nowrap",
  rows: "w-[72px] text-right",
  actions: "w-[148px]",
} as const;

export const PAYROLL_INPUT_LINE_COL_CLASS = {
  type: "w-[100px]",
  code: "w-[96px]",
  quantity: "w-[72px] text-right",
  unit: "w-[72px]",
  amount: "w-[96px] text-right",
  note: "w-[min(140px,12vw)]",
  actions: "w-[72px]",
} as const;

export const PAYROLL_PERIOD_LIST_COL_MIN_WIDTHS = {
  id: 64,
  name: 120,
  status: 72,
  cutoff: 88,
  actions: 104,
} as const;

export const PAYROLL_EXPORT_RUN_COL_MIN_WIDTHS = {
  period: 88,
  target: 96,
  status: 72,
  employees: 56,
  rows: 56,
  amount: 80,
  created: 88,
  download: 96,
} as const;

export const PAYROLL_ALLOWANCE_LIST_COL_MIN_WIDTHS = {
  employee: 120,
  type: 72,
  label: 96,
  amount: 72,
  taxable: 56,
  sv: 56,
} as const;

export const PAYROLL_PERIOD_EMPLOYEE_COL_MIN_WIDTHS = {
  employee: 120,
  status: 72,
  rows: 56,
  actions: 104,
} as const;

export const PAYROLL_INPUT_LINE_COL_MIN_WIDTHS = {
  type: 72,
  code: 64,
  quantity: 56,
  unit: 56,
  amount: 72,
  note: 96,
  actions: 56,
} as const;

export const PAYROLL_LIST_TABLE_CLASS = LIST_TABLE_CLASS;
