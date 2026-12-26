"use client";

import { useMemo } from "react";
import {
  AFC_BROWSE_COL_MIN_WIDTHS,
  AFC_BROWSE_COL_WIDTHS,
  type ActualFamiliesBrowseColumnId,
} from "@/lib/finance/actual-families-ui-patterns";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";

export function useActualFamiliesBrowseLayout(t: (key: string) => string) {
  const columns = useMemo(
    () => [
      {
        id: "project" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.project,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.project,
        hideable: false,
        label: t("finance.planBudget.colProject"),
      },
      {
        id: "currency" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.currency,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.currency,
        hideable: false,
        label: t("finance.budgetVsActual.colCurrency"),
      },
      {
        id: "vendor" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.vendor,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.vendor,
        label: t("finance.actualFamiliesComparison.colVendor"),
      },
      {
        id: "employee" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.employee,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.employee,
        label: t("finance.actualFamiliesComparison.colEmployee"),
      },
      {
        id: "plan" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.plan,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.plan,
        hideable: false,
        label: t("finance.budgetVsActual.colPlan"),
      },
      {
        id: "invoicePipeline" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.invoicePipeline,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.invoicePipeline,
        label: t("finance.budgetVsActual.colPipeline"),
      },
      {
        id: "invoiceIssued" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.invoiceIssued,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.invoiceIssued,
        label: t("finance.actualFamiliesComparison.colInvoiceIssued"),
      },
      {
        id: "cashPayment" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.cashPayment,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.cashPayment,
        label: t("finance.actualFamiliesComparison.colCashPayment"),
      },
      {
        id: "vendorAp" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.vendorAp,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.vendorAp,
        label: t("finance.actualFamiliesComparison.colVendorAp"),
      },
      {
        id: "fepr" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.fepr,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.fepr,
        label: t("finance.actualFamiliesComparison.colFepr"),
      },
      {
        id: "netTotal" as ActualFamiliesBrowseColumnId,
        defaultWidth: AFC_BROWSE_COL_WIDTHS.netTotal,
        minWidth: AFC_BROWSE_COL_MIN_WIDTHS.netTotal,
        hideable: false,
        label: t("finance.actualFamiliesComparison.colNetTotal"),
      },
    ],
    [t],
  );

  return useListBrowseTableLayout({
    storageKey: "easy-erp:finance-actual-families-browse-v5",
    columns,
  });
}

export type { ActualFamiliesBrowseColumnId };
