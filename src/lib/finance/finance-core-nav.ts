/**
 * Finance-Vertikalbaum: Kernbereich (Steuerung) vs. Vertrieb — feste Reihenfolge für IA und Tests.
 *
 * - `FINANCE_NAV_TREE_CORE_ORDER`: **Single Source of Truth** für die Hub-Navigation „Finanzkern“.
 *   IA: nur **Finanz-Steuerung** (One-Pager Desktop: Analyse → Cash → Bestand → Bewegung).
 *   Die KPI-**Finanzübersicht** (`Routes.finance.root`) ist nur über die Sidebar erreichbar — kein Hub-Tab.
 * - `FINANCE_VERTICAL_CORE_ORDER`: Routen für `isFinanceCoreRoute`, `MANAGEMENT_ENTRY_ROUTE_PRIORITY`.
 */

import { Routes } from "@/lib/routes";

/** Sidebar-Sektion „Vertrieb“ — Verkaufsweg Angebot → Rechnung, flach. */
export const FINANCE_NAV_AUFTRAG_ORDER = [
  Routes.finance.offers,
  Routes.finance.orders,
  Routes.finance.deliveryNotes,
  Routes.finance.invoicesCore,
  Routes.finance.creditNotes,
  Routes.finance.dunning,
  Routes.finance.openItems,
] as const;

export function financeAuftragNavLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.offers]: "nav.offers",
    [Routes.finance.orders]: "nav.orders",
    [Routes.finance.deliveryNotes]: "nav.deliveryNotes",
    [Routes.finance.invoicesCore]: "nav.invoices",
    [Routes.finance.creditNotes]: "nav.creditNotes",
    [Routes.finance.dunning]: "nav.dunning",
    [Routes.finance.openItems]: "nav.openItems",
  };
  return map[href] ?? href;
}

/** Sidebar-Gruppe „Steuerung“ — Zahlenstrecke plus Zahlungen, flach. */
export const FINANCE_NAV_STEUERUNG_ORDER = [
  Routes.finance.root,
  Routes.finance.steering,
  Routes.finance.planBudget,
  Routes.finance.payments,
  Routes.finance.accountsPayable,
  Routes.finance.datevExport,
] as const;

export function financeSteuerungNavLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.root]: "finance.navigation.overview",
    [Routes.finance.steering]: "finance.navigation.steering",
    [Routes.finance.planBudget]: "finance.navigation.planBudget",
    [Routes.finance.payments]: "finance.navigation.paymentsNav",
    [Routes.finance.accountsPayable]: "finance.navigation.payablesNav",
    [Routes.finance.datevExport]: "finance.navigation.datevExport",
  };
  return map[href] ?? href;
}

/** Hub „Finanzkern“ — gleiche Reihenfolge wie `FinanceSectionTree` (`financeCoreItems`). */
export const FINANCE_NAV_TREE_CORE_ORDER = [Routes.finance.steering] as const;

export const FINANCE_NAV_TREE_CORE_SET = new Set<string>(FINANCE_NAV_TREE_CORE_ORDER);

/** i18n-Keys für Finanzkern-Sidebar-Unterpunkte. */
export function financeCoreNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.steering]: "finance.navigation.steering",
  };
  return map[href] ?? href;
}

/** Hub „Plan / Budget“ — Soll-Quelle, Budget-vs-Ist und Ist-Familien (ohne Plus-Routen). */
export const FINANCE_NAV_TREE_PLAN_BUDGET_ORDER = [
  Routes.finance.planBudget,
  Routes.finance.budgetVsActual,
  Routes.finance.actualFamiliesComparison,
] as const;

export const FINANCE_NAV_TREE_PLAN_BUDGET_SET = new Set<string>(FINANCE_NAV_TREE_PLAN_BUDGET_ORDER);

/** i18n-Keys für Plan/Budget-Sidebar-Unterpunkte (gleiche Labels wie ehemalige Hub-Tabs). */
export function financePlanBudgetNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.planBudget]: "finance.navigation.planBudget",
    [Routes.finance.budgetVsActual]: "finance.navigation.budgetVsActual",
    [Routes.finance.actualFamiliesComparison]: "finance.navigation.actualFamiliesComparison",
  };
  return map[href] ?? href;
}

/** Hub „Vertrieb“ — Vertriebsbelege: Angebote, Bestellungen, Rechnungen, Gutschriften, Mahnungen. */
export const FINANCE_NAV_TREE_SALES_ORDER = [
  Routes.finance.sales,
  Routes.finance.offers,
  Routes.finance.orders,
  Routes.finance.invoicesCore,
  Routes.finance.invoices,
  Routes.finance.creditNotes,
  Routes.finance.dunning,
] as const;

export const FINANCE_NAV_TREE_SALES_SET = new Set<string>(FINANCE_NAV_TREE_SALES_ORDER);

/** Vertriebs-Belege — In-Page-Menubar unter Sidebar „Vertriebsbelege“ (ohne Hub-Landing `/sales`). */
export const FINANCE_NAV_TREE_SALES_DOCUMENT_ORDER = [
  Routes.finance.offers,
  Routes.finance.orders,
  Routes.finance.invoicesCore,
  Routes.finance.creditNotes,
  Routes.finance.dunning,
] as const;

export const FINANCE_NAV_TREE_SALES_DOCUMENT_SET = new Set<string>(
  FINANCE_NAV_TREE_SALES_DOCUMENT_ORDER,
);

/** i18n-Keys für Vertriebsbelege-Menüleiste (Angebote … Mahnungen). */
export function financeSalesDocumentsNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.offers]: "nav.offers",
    [Routes.finance.orders]: "nav.orders",
    [Routes.finance.invoicesCore]: "nav.invoices",
    [Routes.finance.creditNotes]: "nav.creditNotes",
    [Routes.finance.dunning]: "nav.dunning",
  };
  return map[href] ?? href;
}

/**
 * Sidebar-Unterpunkte unter „Vertrieb & Forderungen“ — einzelne Belegflächen
 * (Lieferscheine, Proforma; Forderungen als eigener Hub).
 */
export const FINANCE_NAV_TREE_SALES_RECEIVABLES_STANDALONE_ORDER = [
  Routes.finance.deliveryNotes,
  Routes.finance.proformaInvoices,
] as const;

export const FINANCE_NAV_TREE_SALES_RECEIVABLES_STANDALONE_SET = new Set<string>(
  FINANCE_NAV_TREE_SALES_RECEIVABLES_STANDALONE_ORDER,
);

/** Hub „Forderungen“ — Forderungsbericht und Offene Posten (In-Page-Menüleiste). */
export const FINANCE_NAV_TREE_RECEIVABLES_HUB_ORDER = [
  Routes.finance.receivablesReporting,
  Routes.finance.openItems,
] as const;

export const FINANCE_NAV_TREE_RECEIVABLES_HUB_SET = new Set<string>(
  FINANCE_NAV_TREE_RECEIVABLES_HUB_ORDER,
);

/** i18n-Keys für eigenständige Sidebar-Punkte unter Vertrieb & Forderungen. */
export function financeSalesReceivablesStandaloneLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.deliveryNotes]: "nav.deliveryNotes",
    [Routes.finance.proformaInvoices]: "finance.navigation.proforma",
  };
  return map[href] ?? href;
}

/** i18n-Keys für Forderungen-Hub-Menüleiste (Bericht · Offene Posten). */
export function financeReceivablesHubNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.receivablesReporting]: "finance.navigation.receivablesReportingNav",
    [Routes.finance.openItems]: "nav.openItems",
  };
  return map[href] ?? href;
}

/** Verbindlichkeiten: AP-Bestand und AP-Steuerung. */
export const FINANCE_NAV_TREE_PAYABLES_HUB_ORDER = [
  Routes.finance.accountsPayable,
  Routes.finance.apLiabilitiesSteering,
] as const;

/** Mitarbeiter-Zahlungsläufe: operative Liste und Foundation-Sicht (wie Verbindlichkeiten-Hub). */
export const FINANCE_NAV_TREE_EMPLOYEE_PAYMENTS_HUB_ORDER = [
  Routes.finance.employeePaymentRuns,
  Routes.finance.employeePaymentRunVisibility,
] as const;

/** Zahlungsausführung inkl. Mitarbeiter- und Lieferanten-Zahlungsläufe. */
export const FINANCE_NAV_TREE_PAYMENTS_HUB_ORDER = [
  Routes.finance.payments,
  Routes.finance.employeePaymentRuns,
  Routes.finance.employeePaymentRunVisibility,
  Routes.finance.vendorPaymentRuns,
  Routes.finance.vendorPaymentReporting,
] as const;

/** Zahlungsbelege (Quittungen, Spesen, Bestätigungen). */
export const FINANCE_NAV_TREE_PAYMENT_DOCUMENTS_HUB_ORDER = [
  Routes.finance.receipts,
  Routes.finance.expenseReceipts,
  Routes.finance.paymentConfirmations,
] as const;

/** Register: Dokumenten-Registry und Audit. */
export const FINANCE_NAV_TREE_CONTROL_REGISTER_HUB_ORDER = [
  Routes.finance.documentRegistry,
  Routes.finance.audit,
] as const;

/** Lieferanten-Zahlungsläufe und Reporting. */
export const FINANCE_NAV_TREE_VENDOR_PAYMENTS_HUB_ORDER = [
  Routes.finance.vendorPaymentRuns,
  Routes.finance.vendorPaymentReporting,
] as const;

/** Hub „Finanzoperationen“ — operative Debitoren-/Kreditoren- und Zahlungsflüsse (ohne Plus-Routen). */
export const FINANCE_NAV_TREE_OPERATIONS_ORDER = [
  Routes.finance.receivablesReporting,
  Routes.finance.openItems,
  Routes.finance.accountsPayable,
  Routes.finance.apLiabilitiesSteering,
  Routes.finance.payments,
  Routes.finance.employeePaymentRuns,
  Routes.finance.employeePaymentRunVisibility,
] as const;

export const FINANCE_NAV_TREE_OPERATIONS_SET = new Set<string>(FINANCE_NAV_TREE_OPERATIONS_ORDER);

/** Plus-Routen unter Finanzoperationen (nur wenn Finance Plus aktiv). */
export const FINANCE_NAV_TREE_OPERATIONS_PLUS_ORDER = [
  Routes.finance.receivablesAnalytics,
  Routes.finance.tax,
  Routes.finance.templates,
] as const;

/** i18n-Keys für Finanzoperationen-Sidebar-Unterpunkte (Kern-Routen). */
export function financeOperationsNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.receivablesReporting]: "nav.receivablesReporting",
    [Routes.finance.openItems]: "nav.openItems",
    [Routes.finance.accountsPayable]: "nav.accountsPayable",
    [Routes.finance.apLiabilitiesSteering]: "nav.apLiabilitiesSteering",
    [Routes.finance.payments]: "nav.payments",
    [Routes.finance.employeePaymentRuns]: "nav.employeePaymentRuns",
    [Routes.finance.employeePaymentRunVisibility]: "nav.employeePaymentRunVisibility",
    [Routes.finance.receivablesAnalytics]: "nav.receivablesAnalytics",
    [Routes.finance.tax]: "nav.taxManagement",
    [Routes.finance.templates]: "nav.emailTemplates",
  };
  return map[href] ?? href;
}

/** Hub „Belege & Dokumente“ — Sidebar-Unterpunkte (ohne Hub-Landing `/documents`, ohne Belegscan — eigener Sidebar-Eintrag). */
export const FINANCE_NAV_TREE_DOCUMENTS_SUBITEM_ORDER = [
  Routes.finance.deliveryNotes,
  Routes.finance.proformaInvoices,
  Routes.finance.receipts,
  Routes.finance.expenseReceipts,
  Routes.finance.paymentConfirmations,
] as const;

/** Alle Routen unter „Belege & Dokumente“ inkl. Hub-Landing und Unter-Hubs. */
export const FINANCE_NAV_TREE_DOCUMENTS_PATH_PREFIX = [
  Routes.finance.documents,
  `${Routes.finance.documents}/inbox`,
  `${Routes.finance.documents}/operations`,
  ...FINANCE_NAV_TREE_DOCUMENTS_SUBITEM_ORDER,
] as const;

/** i18n-Keys für Belege-&-Dokumente-Sidebar-Unterpunkte. */
export function financeDocumentsNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.deliveryNotes]: "nav.deliveryNotes",
    [Routes.finance.proformaInvoices]: "nav.proformaInvoices",
    [Routes.finance.receipts]: "nav.receipts",
    [Routes.finance.expenseReceipts]: "nav.expenseReceipts",
    [Routes.finance.paymentConfirmations]: "nav.paymentConfirmations",
  };
  return map[href] ?? href;
}

/** Hub „Kontrolle & Register“ — Sidebar-Unterpunkte (Register + Lieferanten-Zahlungen). */
export const FINANCE_NAV_TREE_CONTROL_SUBITEM_ORDER = [
  ...FINANCE_NAV_TREE_CONTROL_REGISTER_HUB_ORDER,
  ...FINANCE_NAV_TREE_VENDOR_PAYMENTS_HUB_ORDER,
] as const;

/** Plus-Unterpunkt unter Kontrolle & Register. */
export const FINANCE_NAV_TREE_CONTROL_PLUS_SUBITEM_ORDER = [Routes.finance.customFields] as const;

/** Alle Routen unter „Kontrolle & Register“. */
export const FINANCE_NAV_TREE_CONTROL_PATH_PREFIX = [
  Routes.finance.control,
  ...FINANCE_NAV_TREE_CONTROL_SUBITEM_ORDER,
  Routes.finance.customFields,
  Routes.finance.vendorPaymentRunsAlias,
] as const;

/** i18n-Keys für Kontrolle-&-Register-Sidebar-Unterpunkte. */
export function financeControlNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.documentRegistry]: "nav.documentRegistry",
    [Routes.finance.audit]: "nav.auditLog",
    [Routes.finance.vendorPaymentRuns]: "nav.vendorPaymentRuns",
    [Routes.finance.vendorPaymentReporting]: "nav.vendorPaymentReporting",
    [Routes.finance.customFields]: "nav.customFields",
  };
  return map[href] ?? href;
}

/* ------------------------------------------------------------------ *
 * Flow-Hubs (Geldfluss-Konsolidierung, 6 → 3 Hubs)
 *
 * Die 6 alten Hubs werden zu 3 prozessorientierten Flow-Hubs zusammengelegt.
 * Jeder Hub gruppiert seine Unterpunkte unter Zwischenüberschriften (`groupLabel`).
 * Bestehende `*_ORDER`-Arrays und Label-Mapper bleiben Single Source of Truth.
 * ------------------------------------------------------------------ */

/** Hub 2 „Vertrieb & Forderungen“ — eigenständige Beleg-/Forderungsflächen (nicht Vertriebsbelege-Menüleiste). */
export const FINANCE_NAV_HUB_SALES_DOCS_ORDER = [
  Routes.finance.deliveryNotes,
  Routes.finance.proformaInvoices,
] as const;

/** Hub 2 „Vertrieb & Forderungen“ — Forderungs-Worklists (Sidebar, nicht Vertriebsbelege-Menüleiste). */
export const FINANCE_NAV_HUB_RECEIVABLES_ORDER = [
  Routes.finance.receivablesReporting,
  Routes.finance.openItems,
] as const;

/** Hub 3 „Zahlungen & Register“ — Verbindlichkeiten + Zahlungsausführung (Legacy-Alias). */
export const FINANCE_NAV_HUB_PAYMENTS_ORDER = [
  ...FINANCE_NAV_TREE_PAYABLES_HUB_ORDER,
  ...FINANCE_NAV_TREE_PAYMENTS_HUB_ORDER,
] as const;

/** Hub 3 „Zahlungen & Register“ — Zahlungsbelege (Legacy-Alias). */
export const FINANCE_NAV_HUB_PAYMENT_DOCS_ORDER = [...FINANCE_NAV_TREE_PAYMENT_DOCUMENTS_HUB_ORDER] as const;

/** KPI-Übersicht, Steering Single-View, Phase-2-Vergleiche — Deep Dives nur noch als Steuerungs-`view`. */
export const FINANCE_VERTICAL_CORE_ORDER = [
  Routes.finance.root,
  Routes.finance.steering,
] as const;

export const FINANCE_VERTICAL_CORE_SET = new Set<string>(FINANCE_VERTICAL_CORE_ORDER);

/** Aus der Vertriebs-Liste ausgeschlossen — erscheinen nur unter „Finanzkern“. */
export function isFinanceCoreRoute(href: string): boolean {
  return FINANCE_VERTICAL_CORE_SET.has(href);
}

function matchesFinancePathPrefix(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** Vertriebsbelege-Menüleiste (Angebote … Mahnungen, inkl. Legacy-Rechnungsroute). */
export function isFinanceSalesDocumentsRoute(pathname: string): boolean {
  if (pathname === Routes.finance.invoices || pathname.startsWith(`${Routes.finance.invoices}/`)) {
    return true;
  }
  return FINANCE_NAV_TREE_SALES_DOCUMENT_ORDER.some((route) => matchesFinancePathPrefix(pathname, route));
}

/** Forderungen-Hub (Bericht + Offene Posten). */
export function isFinanceReceivablesHubRoute(pathname: string): boolean {
  return FINANCE_NAV_TREE_RECEIVABLES_HUB_ORDER.some((route) =>
    matchesFinancePathPrefix(pathname, route),
  );
}

export function financePayablesHubNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.accountsPayable]: "finance.navigation.payablesNav",
    [Routes.finance.apLiabilitiesSteering]: "finance.navigation.payablesSteeringNav",
  };
  return map[href] ?? href;
}

export function financeEmployeePaymentsHubNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.employeePaymentRuns]: "finance.navigation.employeeRunsNav",
    [Routes.finance.employeePaymentRunVisibility]: "finance.navigation.employeeRunsVisibilityNav",
  };
  return map[href] ?? href;
}

export function financePaymentsHubNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.payments]: "finance.navigation.paymentsNav",
    [Routes.finance.employeePaymentRuns]: "finance.navigation.employeeRunsNav",
    [Routes.finance.employeePaymentRunVisibility]: "finance.navigation.employeeRunsVisibilityNav",
    [Routes.finance.vendorPaymentRuns]: "finance.navigation.vendorRunsNav",
    [Routes.finance.vendorPaymentReporting]: "finance.navigation.vendorReportingNav",
  };
  return map[href] ?? href;
}

export function financePaymentDocumentsHubNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.receipts]: "finance.navigation.receiptsNav",
    [Routes.finance.expenseReceipts]: "finance.navigation.expenseReceiptsNav",
    [Routes.finance.paymentConfirmations]: "finance.navigation.paymentConfirmationsNav",
  };
  return map[href] ?? href;
}

export function financeControlRegisterHubNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.documentRegistry]: "finance.navigation.documentRegistryNav",
    [Routes.finance.audit]: "finance.navigation.auditNav",
  };
  return map[href] ?? href;
}

export function financeVendorPaymentsHubNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.finance.vendorPaymentRuns]: "finance.navigation.vendorRunsNav",
    [Routes.finance.vendorPaymentReporting]: "finance.navigation.vendorReportingNav",
  };
  return map[href] ?? href;
}

function routeInFinanceHubOrder(pathname: string, order: readonly string[]): boolean {
  return order.some((route) => matchesFinancePathPrefix(pathname, route));
}

export function isFinancePayablesHubRoute(pathname: string): boolean {
  return routeInFinanceHubOrder(pathname, FINANCE_NAV_TREE_PAYABLES_HUB_ORDER);
}

export function isFinanceEmployeePaymentsHubRoute(pathname: string): boolean {
  return FINANCE_NAV_TREE_EMPLOYEE_PAYMENTS_HUB_ORDER.some((route) =>
    matchesFinancePathPrefix(pathname, route),
  );
}

export function isFinancePaymentsHubRoute(pathname: string): boolean {
  return routeInFinanceHubOrder(pathname, FINANCE_NAV_TREE_PAYMENTS_HUB_ORDER);
}

export function isFinancePaymentDocumentsHubRoute(pathname: string): boolean {
  return routeInFinanceHubOrder(pathname, FINANCE_NAV_TREE_PAYMENT_DOCUMENTS_HUB_ORDER);
}

export function isFinanceControlRegisterHubRoute(pathname: string): boolean {
  return routeInFinanceHubOrder(pathname, FINANCE_NAV_TREE_CONTROL_REGISTER_HUB_ORDER);
}

export function isFinanceVendorPaymentsHubRoute(pathname: string): boolean {
  if (matchesFinancePathPrefix(pathname, Routes.finance.vendorPaymentRunsAlias)) return true;
  return routeInFinanceHubOrder(pathname, FINANCE_NAV_TREE_VENDOR_PAYMENTS_HUB_ORDER);
}

export type FinanceHubMenubarConfig = {
  order: readonly string[];
  labelKey: (href: string) => string;
};

/** Liefert Menüleisten-Konfiguration für die aktuelle Finance-Route — oder null. */
export function resolveFinanceHubMenubar(pathname: string): FinanceHubMenubarConfig | null {
  if (FINANCE_NAV_TREE_CORE_ORDER.some((route) => matchesFinancePathPrefix(pathname, route))) {
    return { order: FINANCE_NAV_TREE_CORE_ORDER, labelKey: financeCoreNavSubitemLabelKey };
  }
  if (routeInFinanceHubOrder(pathname, FINANCE_NAV_TREE_PLAN_BUDGET_ORDER)) {
    return { order: FINANCE_NAV_TREE_PLAN_BUDGET_ORDER, labelKey: financePlanBudgetNavSubitemLabelKey };
  }
  if (isFinanceSalesDocumentsRoute(pathname)) {
    return { order: FINANCE_NAV_TREE_SALES_DOCUMENT_ORDER, labelKey: financeSalesDocumentsNavSubitemLabelKey };
  }
  if (isFinanceReceivablesHubRoute(pathname)) {
    return { order: FINANCE_NAV_TREE_RECEIVABLES_HUB_ORDER, labelKey: financeReceivablesHubNavSubitemLabelKey };
  }
  if (isFinancePayablesHubRoute(pathname)) {
    return { order: FINANCE_NAV_TREE_PAYABLES_HUB_ORDER, labelKey: financePayablesHubNavSubitemLabelKey };
  }
  if (isFinanceEmployeePaymentsHubRoute(pathname)) {
    return {
      order: FINANCE_NAV_TREE_EMPLOYEE_PAYMENTS_HUB_ORDER,
      labelKey: financeEmployeePaymentsHubNavSubitemLabelKey,
    };
  }
  if (isFinancePaymentsHubRoute(pathname)) {
    return { order: FINANCE_NAV_TREE_PAYMENTS_HUB_ORDER, labelKey: financePaymentsHubNavSubitemLabelKey };
  }
  if (isFinancePaymentDocumentsHubRoute(pathname)) {
    return {
      order: FINANCE_NAV_TREE_PAYMENT_DOCUMENTS_HUB_ORDER,
      labelKey: financePaymentDocumentsHubNavSubitemLabelKey,
    };
  }
  if (isFinanceControlRegisterHubRoute(pathname)) {
    return {
      order: FINANCE_NAV_TREE_CONTROL_REGISTER_HUB_ORDER,
      labelKey: financeControlRegisterHubNavSubitemLabelKey,
    };
  }
  if (isFinanceVendorPaymentsHubRoute(pathname)) {
    return {
      order: FINANCE_NAV_TREE_VENDOR_PAYMENTS_HUB_ORDER,
      labelKey: financeVendorPaymentsHubNavSubitemLabelKey,
    };
  }
  return null;
}

/** Watchlist-Shell-Toolbar: Finanzübersicht und Finanzkern-One-Pager. */
export function isFinanceWatchlistShellRoute(pathname: string | null | undefined): boolean {
  if (!pathname?.startsWith("/dashboard/finance")) return false;
  if (pathname === Routes.finance.root) return true;
  return FINANCE_NAV_TREE_CORE_ORDER.some((route) => matchesFinancePathPrefix(pathname, route));
}
