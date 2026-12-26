"use client";

import { useMemo } from "react";
import {
  PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS,
  PLAN_BUDGET_BROWSE_COL_WIDTHS,
  type PlanBudgetBrowseColumnId,
} from "@/lib/finance/plan-budget-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function usePlanBudgetBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "scenario" as PlanBudgetBrowseColumnId,
        defaultWidth: PLAN_BUDGET_BROWSE_COL_WIDTHS.scenario,
        minWidth: PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS.scenario,
        label: t("finance.planBudget.colScenario"),
      },
      {
        id: "period" as PlanBudgetBrowseColumnId,
        defaultWidth: PLAN_BUDGET_BROWSE_COL_WIDTHS.period,
        minWidth: PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS.period,
        label: t("finance.planBudget.colPeriod"),
      },
      {
        id: "legalEntity" as PlanBudgetBrowseColumnId,
        defaultWidth: PLAN_BUDGET_BROWSE_COL_WIDTHS.legalEntity,
        minWidth: PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS.legalEntity,
        label: t("finance.planBudget.colLegalEntity"),
      },
      {
        id: "project" as PlanBudgetBrowseColumnId,
        defaultWidth: PLAN_BUDGET_BROWSE_COL_WIDTHS.project,
        minWidth: PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS.project,
        label: t("finance.planBudget.colProject"),
      },
      {
        id: "costCenter" as PlanBudgetBrowseColumnId,
        defaultWidth: PLAN_BUDGET_BROWSE_COL_WIDTHS.costCenter,
        minWidth: PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS.costCenter,
        label: t("finance.planBudget.colCostCenter"),
      },
      {
        id: "amount" as PlanBudgetBrowseColumnId,
        defaultWidth: PLAN_BUDGET_BROWSE_COL_WIDTHS.amount,
        minWidth: PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS.amount,
        hideable: false,
        label: t("finance.planBudget.colAmount"),
      },
      {
        id: "remark" as PlanBudgetBrowseColumnId,
        defaultWidth: PLAN_BUDGET_BROWSE_COL_WIDTHS.remark,
        minWidth: PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS.remark,
        label: t("finance.planBudget.colRemark"),
      },
      {
        id: "actions" as PlanBudgetBrowseColumnId,
        defaultWidth: PLAN_BUDGET_BROWSE_COL_WIDTHS.actions,
        minWidth: PLAN_BUDGET_BROWSE_COL_MIN_WIDTHS.actions,
        hideable: false,
        label: t("finance.planBudget.colActions"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:finance-plan-budget-browse-v2",
    columns,
  });
}

export type { PlanBudgetBrowseColumnId };
