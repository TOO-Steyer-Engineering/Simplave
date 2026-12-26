import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

/** Feste Spaltenbreiten für Planungszuordnungen (Detail) in PCAF. */
export const PROJECT_COST_FORECAST_PLANNING_LIST_TABLE_CLASS = LIST_TABLE_CLASS;

export const PROJECT_COST_FORECAST_PLANNING_LIST_COL_CLASS = {
  date: "w-[96px] whitespace-nowrap",
  employee: "w-[min(160px,14vw)]",
  type: "w-[min(120px,12vw)]",
  hoursStatus: "w-[100px] whitespace-nowrap",
  resolvedHours: "w-[72px] whitespace-nowrap text-right",
  monetaryStatus: "w-[100px] whitespace-nowrap",
  cellAmount: "w-[120px] whitespace-nowrap text-right",
  note: "w-[min(160px,14vw)]",
} as const;

export const PROJECT_COST_FORECAST_PLANNING_LIST_COL_WIDTHS = {
  date: 96,
  employee: 160,
  type: 120,
  hoursStatus: 100,
  resolvedHours: 72,
  monetaryStatus: 100,
  cellAmount: 120,
  note: 160,
} as const;

export const PROJECT_COST_FORECAST_PLANNING_LIST_COL_MIN_WIDTHS = {
  date: 80,
  employee: 96,
  type: 88,
  hoursStatus: 72,
  resolvedHours: 56,
  monetaryStatus: 72,
  cellAmount: 88,
  note: 96,
} as const;
