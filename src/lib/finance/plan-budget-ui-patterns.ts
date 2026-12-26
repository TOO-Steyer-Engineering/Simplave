export const PLAN_BUDGET_BROWSE_COL_WIDTHS = {
  scenario: 140,
  period: 110,
  legalEntity: 160,
  project: 180,
  costCenter: 140,
  amount: 120,
  remark: 200,
  actions: 88,
} as const;

export const PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS = {
  scenario: 100,
  period: 90,
  legalEntity: 120,
  project: 120,
  costCenter: 100,
  amount: 90,
  remark: 120,
  actions: 72,
} as const;

export type PlanBudgetBrowseColumnId = keyof typeof PLAN_BUDGET_BROWSE_COL_WIDTHS;

export const PLAN_BUDGET_BVA_MODE_VALUES = ["invoice", "cash", "ap", "fepr"] as const;
export type PlanBudgetBvaMode = (typeof PLAN_BUDGET_BVA_MODE_VALUES)[number];

export function planBudgetBvaModeToActualModeParam(mode: PlanBudgetBvaMode | ""): string | undefined {
  if (mode === "cash") return "cash";
  if (mode === "ap") return "ap";
  if (mode === "fepr") return "fepr";
  return undefined;
}
