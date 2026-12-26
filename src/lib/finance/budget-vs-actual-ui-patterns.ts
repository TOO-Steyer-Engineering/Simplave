export const BVA_BROWSE_COL_WIDTHS = {
  project: 180,
  currency: 90,
  vendor: 160,
  employee: 160,
  planRevenue: 120,
  planExpense: 120,
  pipeline: 130,
  actual: 130,
  cashPayment: 130,
  vendorAp: 130,
  variance: 120,
  variancePct: 100,
} as const;

export const BVA_BROWSE_COL_MIN_WIDTHS = {
  project: 120,
  currency: 72,
  vendor: 120,
  employee: 120,
  planRevenue: 100,
  planExpense: 100,
  pipeline: 100,
  actual: 100,
  cashPayment: 100,
  vendorAp: 100,
  variance: 90,
  variancePct: 80,
} as const;

export type BudgetVsActualBrowseColumnId = keyof typeof BVA_BROWSE_COL_WIDTHS;

export const BVA_ACTUAL_MODE_PARAMS = ["invoice", "cash", "ap", "fepr"] as const;
export type BvaActualModeParam = (typeof BVA_ACTUAL_MODE_PARAMS)[number];
