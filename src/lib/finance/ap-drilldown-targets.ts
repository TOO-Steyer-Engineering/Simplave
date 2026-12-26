/**
 * Semantische Drilldown-Ziele für AP-KPIs (Steering Phase 2).
 * Routen zeigen auf bestehende Finance-Seiten; keine falsche AP-Bestands-Labels für Zahlungsläufe.
 */

export const AP_DRILLDOWN_TARGET_IDS = [
  "accounts_payable_list_open",
  "accounts_payable_list_due_today",
  "accounts_payable_list_overdue",
  "accounts_payable_list_not_due",
  "accounts_payable_list_no_due_date",
  "accounts_payable_list_aging",
  "vendor_payment_runs_planned",
  "vendor_payment_reporting_executed",
  "expense_receipts_list",
] as const;

export type ApDrilldownTargetId = (typeof AP_DRILLDOWN_TARGET_IDS)[number];
