"use client";

import { useMemo } from "react";
import {
  BVA_BROWSE_COL_MIN_WIDTHS,
  BVA_BROWSE_COL_WIDTHS,
  type BudgetVsActualBrowseColumnId,
} from "@/lib/finance/budget-vs-actual-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useBudgetVsActualBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "project" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.project,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.project,
        hideable: false,
        label: t("finance.planBudget.colProject"),
      },
      {
        id: "currency" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.currency,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.currency,
        hideable: false,
        label: t("finance.budgetVsActual.colCurrency"),
      },
      {
        id: "vendor" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.vendor,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.vendor,
        defaultVisible: false,
        label: t("finance.actualFamiliesComparison.colVendor"),
      },
      {
        id: "employee" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.employee,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.employee,
        defaultVisible: false,
        label: t("finance.actualFamiliesComparison.colEmployee"),
      },
      {
        id: "planRevenue" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.planRevenue,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.planRevenue,
        hideable: false,
        label: t("finance.budgetVsActual.colPlanRevenue"),
      },
      {
        id: "planExpense" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.planExpense,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.planExpense,
        hideable: false,
        label: t("finance.budgetVsActual.colPlanExpense"),
      },
      {
        id: "pipeline" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.pipeline,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.pipeline,
        label: t("finance.budgetVsActual.colPipeline"),
      },
      {
        id: "actual" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.actual,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.actual,
        hideable: false,
        label: t("finance.budgetVsActual.colActual"),
      },
      {
        id: "cashPayment" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.cashPayment,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.cashPayment,
        label: t("finance.actualFamiliesComparison.colCashPayment"),
      },
      {
        id: "vendorAp" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.vendorAp,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.vendorAp,
        label: t("finance.actualFamiliesComparison.colVendorAp"),
      },
      {
        id: "variance" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.variance,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.variance,
        label: t("finance.budgetVsActual.colVariance"),
      },
      {
        id: "variancePct" as BudgetVsActualBrowseColumnId,
        defaultWidth: BVA_BROWSE_COL_WIDTHS.variancePct,
        minWidth: BVA_BROWSE_COL_MIN_WIDTHS.variancePct,
        label: t("finance.budgetVsActual.colVariancePct"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:finance-budget-vs-actual-browse-v5",
    columns,
  });
}

export type { BudgetVsActualBrowseColumnId };
