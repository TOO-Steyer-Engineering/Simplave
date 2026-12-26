import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  FINANCE_NAV_AUFTRAG_ORDER,
  FINANCE_NAV_STEUERUNG_ORDER,
  FINANCE_NAV_TREE_CORE_ORDER,
  FINANCE_NAV_TREE_PLAN_BUDGET_ORDER,
  FINANCE_NAV_TREE_SALES_ORDER,
  FINANCE_NAV_TREE_OPERATIONS_ORDER,
  FINANCE_VERTICAL_CORE_ORDER,
  financeAuftragNavLabelKey,
  financePlanBudgetNavSubitemLabelKey,
  financeSalesDocumentsNavSubitemLabelKey,
  financeSteuerungNavLabelKey,
  isFinanceCoreRoute,
  isFinanceWatchlistShellRoute,
} from "../finance-core-nav";

describe("finance-core-nav", () => {
  it("places finance overview and steering in vertical core", () => {
    expect(FINANCE_VERTICAL_CORE_ORDER).toEqual([
      Routes.finance.root,
      Routes.finance.steering,
    ]);
  });

  it("sidebar tree: one finance-core leaf (desktop one-pager)", () => {
    expect(FINANCE_NAV_TREE_CORE_ORDER).toEqual([Routes.finance.steering]);
  });

  it("splits plan/budget, sales and operations into ordered groups", () => {
    expect([...FINANCE_NAV_TREE_PLAN_BUDGET_ORDER]).toEqual([
      Routes.finance.planBudget,
      Routes.finance.budgetVsActual,
      Routes.finance.actualFamiliesComparison,
    ]);
    expect([...FINANCE_NAV_TREE_SALES_ORDER]).toEqual([
      Routes.finance.sales,
      Routes.finance.offers,
      Routes.finance.orders,
      Routes.finance.invoicesCore,
      Routes.finance.invoices,
      Routes.finance.creditNotes,
      Routes.finance.dunning,
    ]);
    expect([...FINANCE_NAV_TREE_OPERATIONS_ORDER]).toEqual([
      Routes.finance.receivablesReporting,
      Routes.finance.openItems,
      Routes.finance.accountsPayable,
      Routes.finance.apLiabilitiesSteering,
      Routes.finance.payments,
      Routes.finance.employeePaymentRuns,
      Routes.finance.employeePaymentRunVisibility,
    ]);
  });

  it("maps plan/budget subitem routes to i18n keys", () => {
    expect(financePlanBudgetNavSubitemLabelKey(Routes.finance.planBudget)).toBe(
      "finance.navigation.planBudget",
    );
  });

  it("maps sales document menubar routes to i18n keys", () => {
    expect(financeSalesDocumentsNavSubitemLabelKey(Routes.finance.offers)).toBe("nav.offers");
  });

  it("identifies finance core routes", () => {
    expect(isFinanceCoreRoute(Routes.finance.steering)).toBe(true);
    expect(isFinanceCoreRoute(Routes.finance.root)).toBe(true);
    expect(isFinanceCoreRoute(Routes.finance.openItems)).toBe(false);
  });

  it("sidebar Auftrag and Steuerung orders are flat and complete", () => {
    expect([...FINANCE_NAV_AUFTRAG_ORDER]).toEqual([
      Routes.finance.offers,
      Routes.finance.orders,
      Routes.finance.deliveryNotes,
      Routes.finance.invoicesCore,
      Routes.finance.creditNotes,
      Routes.finance.dunning,
      Routes.finance.openItems,
    ]);
    expect([...FINANCE_NAV_STEUERUNG_ORDER]).toEqual([
      Routes.finance.root,
      Routes.finance.steering,
      Routes.finance.planBudget,
      Routes.finance.payments,
      Routes.finance.accountsPayable,
      Routes.finance.datevExport,
    ]);
    expect(financeAuftragNavLabelKey(Routes.finance.offers)).toBe("nav.offers");
    expect(financeAuftragNavLabelKey(Routes.finance.invoicesCore)).toBe("nav.invoices");
    expect(financeSteuerungNavLabelKey(Routes.finance.root)).toBe("finance.navigation.overview");
    expect(financeSteuerungNavLabelKey(Routes.finance.steering)).toBe("finance.navigation.steering");
    expect(financeSteuerungNavLabelKey(Routes.finance.planBudget)).toBe("finance.navigation.planBudget");
    expect(financeSteuerungNavLabelKey(Routes.finance.payments)).toBe("finance.navigation.paymentsNav");
    expect(financeSteuerungNavLabelKey(Routes.finance.accountsPayable)).toBe(
      "finance.navigation.payablesNav",
    );
    expect(financeSteuerungNavLabelKey(Routes.finance.datevExport)).toBe(
      "finance.navigation.datevExport",
    );
  });

  it("shows watchlist shell toolbar only on overview and finance steering", () => {
    expect(isFinanceWatchlistShellRoute(Routes.finance.root)).toBe(true);
    expect(isFinanceWatchlistShellRoute(Routes.finance.steering)).toBe(true);
    expect(isFinanceWatchlistShellRoute(Routes.finance.planBudget)).toBe(false);
    expect(isFinanceWatchlistShellRoute(Routes.finance.offers)).toBe(false);
  });
});
