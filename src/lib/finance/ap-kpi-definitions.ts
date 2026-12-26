/**
 * Kanonischer AP-KPI-Katalog (Definition Layer, kein Steering-UI).
 * Siehe docs/finance/AP_KPI_DEFINITIONS.md — Quellen strikt trennen.
 */

import type { ApDrilldownTargetId } from "./ap-drilldown-targets";

/** Maschinenlesbare Datenquellen für die Source-of-Truth-Matrix. */
export const AP_SOURCE_DOMAINS = [
  "finance_accounts_payable",
  "vendor_payment_runs",
  "vendor_payment_run_items",
  "expense_receipts",
  "payment_confirmations",
  "finance_payments",
] as const;

export type ApSourceDomain = (typeof AP_SOURCE_DOMAINS)[number];

/** KPI-Semantik laut Spezifikation (Bestand vs. Bewegung vs. Belegnachweis). */
export type ApKpiSemanticKind = "ap_stock" | "planned_payment" | "executed_payment" | "expense_evidence";

export type ApAggregationKind =
  | "balance_snapshot"
  | "aging_bucket_snapshot"
  | "movement_sum";

/**
 * Primärer Zeitanker je KPI (Details in Docs).
 * - evaluation_at_date_with_due_date_context: Stichtag + due_date für Slices
 * - due_date: Kalenderdatum Fälligkeit
 * - planned_execution_or_equivalent: z. B. Run-Submitted / geplanter Ausführungszeitpunkt (Prozess)
 * - executed_at_or_completion_equivalent: Item executed_at / Run execution_status
 * - expense_date: Belegdatum Ausgabe
 */
export type ApKpiTimeAnchor =
  | "evaluation_at_date_with_due_date_context"
  | "due_date"
  | "planned_execution_or_equivalent"
  | "executed_at_or_completion_equivalent"
  | "expense_date";

export const AP_KPI_IDS = [
  "open_liabilities",
  "due_today_liabilities",
  "overdue_liabilities",
  "not_due_liabilities",
  "no_due_date_liabilities",
  "ap_aging",
  "planned_outflow",
  "executed_outflow",
  "expenses_recorded",
] as const;

export type ApKpiId = (typeof AP_KPI_IDS)[number];

export type ApKpiDefinition = {
  readonly id: ApKpiId;
  /** i18n-Key für Anzeigenamen (financeApKpi.*) */
  readonly displayNameKey: string;
  readonly semanticKind: ApKpiSemanticKind;
  /** Kanonische Quelle(n) für Auswertung dieses KPI. */
  readonly canonicalSources: readonly ApSourceDomain[];
  /** Explizit ausgeschlossene Quellen (Fehlbedienung verhindern). */
  readonly forbiddenSources: readonly ApSourceDomain[];
  /** Für isSourceAllowedForKpi: erlaubte Domains (meist = canonical). */
  readonly allowedSources: readonly ApSourceDomain[];
  readonly timeAnchor: ApKpiTimeAnchor;
  readonly defaultAggregation: ApAggregationKind;
  readonly defaultDrilldownTarget: ApDrilldownTargetId;
};

function def(
  row: Omit<ApKpiDefinition, "allowedSources"> & { allowedSources?: readonly ApSourceDomain[] }
): ApKpiDefinition {
  const allowedSources = row.allowedSources ?? row.canonicalSources;
  return { ...row, allowedSources };
}

/**
 * Fixierter KPI-Katalog (v1). Erweiterungen nur mit Doc-Update und Tests.
 */
export const AP_KPI_CATALOG: { readonly [K in ApKpiId]: ApKpiDefinition } = {
  open_liabilities: def({
    id: "open_liabilities",
    displayNameKey: "financeApKpi.openLiabilities",
    semanticKind: "ap_stock",
    canonicalSources: ["finance_accounts_payable"],
    forbiddenSources: [
      "vendor_payment_runs",
      "vendor_payment_run_items",
      "expense_receipts",
      "payment_confirmations",
      "finance_payments",
    ],
    timeAnchor: "evaluation_at_date_with_due_date_context",
    defaultAggregation: "balance_snapshot",
    defaultDrilldownTarget: "accounts_payable_list_open",
  }),

  due_today_liabilities: def({
    id: "due_today_liabilities",
    displayNameKey: "financeApKpi.dueTodayLiabilities",
    semanticKind: "ap_stock",
    canonicalSources: ["finance_accounts_payable"],
    forbiddenSources: [
      "vendor_payment_runs",
      "vendor_payment_run_items",
      "expense_receipts",
      "payment_confirmations",
      "finance_payments",
    ],
    timeAnchor: "due_date",
    defaultAggregation: "balance_snapshot",
    defaultDrilldownTarget: "accounts_payable_list_due_today",
  }),

  overdue_liabilities: def({
    id: "overdue_liabilities",
    displayNameKey: "financeApKpi.overdueLiabilities",
    semanticKind: "ap_stock",
    canonicalSources: ["finance_accounts_payable"],
    forbiddenSources: [
      "vendor_payment_runs",
      "vendor_payment_run_items",
      "expense_receipts",
      "payment_confirmations",
      "finance_payments",
    ],
    timeAnchor: "due_date",
    defaultAggregation: "balance_snapshot",
    defaultDrilldownTarget: "accounts_payable_list_overdue",
  }),

  not_due_liabilities: def({
    id: "not_due_liabilities",
    displayNameKey: "financeApKpi.notDueLiabilities",
    semanticKind: "ap_stock",
    canonicalSources: ["finance_accounts_payable"],
    forbiddenSources: [
      "vendor_payment_runs",
      "vendor_payment_run_items",
      "expense_receipts",
      "payment_confirmations",
      "finance_payments",
    ],
    timeAnchor: "due_date",
    defaultAggregation: "balance_snapshot",
    defaultDrilldownTarget: "accounts_payable_list_not_due",
  }),

  no_due_date_liabilities: def({
    id: "no_due_date_liabilities",
    displayNameKey: "financeApKpi.noDueDateLiabilities",
    semanticKind: "ap_stock",
    canonicalSources: ["finance_accounts_payable"],
    forbiddenSources: [
      "vendor_payment_runs",
      "vendor_payment_run_items",
      "expense_receipts",
      "payment_confirmations",
      "finance_payments",
    ],
    timeAnchor: "evaluation_at_date_with_due_date_context",
    defaultAggregation: "balance_snapshot",
    defaultDrilldownTarget: "accounts_payable_list_no_due_date",
  }),

  ap_aging: def({
    id: "ap_aging",
    displayNameKey: "financeApKpi.apAging",
    semanticKind: "ap_stock",
    canonicalSources: ["finance_accounts_payable"],
    forbiddenSources: ["expense_receipts", "payment_confirmations", "finance_payments"],
    allowedSources: ["finance_accounts_payable"],
    timeAnchor: "due_date",
    defaultAggregation: "aging_bucket_snapshot",
    defaultDrilldownTarget: "accounts_payable_list_aging",
  }),

  planned_outflow: def({
    id: "planned_outflow",
    displayNameKey: "financeApKpi.plannedOutflow",
    semanticKind: "planned_payment",
    canonicalSources: ["vendor_payment_runs", "vendor_payment_run_items"],
    forbiddenSources: [
      "finance_accounts_payable",
      "expense_receipts",
      "payment_confirmations",
      "finance_payments",
    ],
    allowedSources: ["vendor_payment_runs", "vendor_payment_run_items"],
    timeAnchor: "planned_execution_or_equivalent",
    defaultAggregation: "movement_sum",
    defaultDrilldownTarget: "vendor_payment_runs_planned",
  }),

  executed_outflow: def({
    id: "executed_outflow",
    displayNameKey: "financeApKpi.executedOutflow",
    semanticKind: "executed_payment",
    canonicalSources: ["vendor_payment_run_items"],
    forbiddenSources: [
      "finance_accounts_payable",
      "expense_receipts",
      "payment_confirmations",
      "finance_payments",
    ],
    allowedSources: ["vendor_payment_runs", "vendor_payment_run_items"],
    timeAnchor: "executed_at_or_completion_equivalent",
    defaultAggregation: "movement_sum",
    defaultDrilldownTarget: "vendor_payment_reporting_executed",
  }),

  expenses_recorded: def({
    id: "expenses_recorded",
    displayNameKey: "financeApKpi.expensesRecorded",
    semanticKind: "expense_evidence",
    canonicalSources: ["expense_receipts"],
    forbiddenSources: [
      "finance_accounts_payable",
      "vendor_payment_runs",
      "vendor_payment_run_items",
      "payment_confirmations",
      "finance_payments",
    ],
    allowedSources: ["expense_receipts"],
    timeAnchor: "expense_date",
    defaultAggregation: "movement_sum",
    defaultDrilldownTarget: "expense_receipts_list",
  }),
} as const;

export const AP_STOCK_KPI_IDS: readonly ApKpiId[] = [
  "open_liabilities",
  "due_today_liabilities",
  "overdue_liabilities",
  "not_due_liabilities",
  "no_due_date_liabilities",
  "ap_aging",
];

export function isApStockKpiId(id: ApKpiId): boolean {
  return (AP_STOCK_KPI_IDS as readonly string[]).includes(id);
}

export function getApKpiDefinition(id: ApKpiId): ApKpiDefinition {
  return AP_KPI_CATALOG[id];
}

export function isSourceDomainAllowedForKpi(kpiId: ApKpiId, source: ApSourceDomain): boolean {
  return getApKpiDefinition(kpiId).allowedSources.includes(source);
}

export function isSourceDomainForbiddenForKpi(kpiId: ApKpiId, source: ApSourceDomain): boolean {
  return getApKpiDefinition(kpiId).forbiddenSources.includes(source);
}
