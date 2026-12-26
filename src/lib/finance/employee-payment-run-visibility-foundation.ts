/**
 * FEPR1 / FEPR2 — Finance Employee Payment Run Visibility & Quellen-Klassifikation
 *
 * Nach FEPR2: kanonische Tabellen `employee_payment_runs` / `employee_payment_run_items` als
 * Employee-Payment-Run-Wahrheit; andere Quellen bleiben ausgeschlossen oder Kontext-only.
 *
 * UI-Texte ausschließlich über i18n (keine Hardcodes in Verbrauchern).
 *
 * @see docs/finance/FEPR1_FINANCE_EMPLOYEE_PAYMENT_RUN_VISIBILITY_FOUNDATION.md
 * @see docs/finance/FEPR2_FINANCE_CANONICAL_EMPLOYEE_PAYMENT_RUN_FOUNDATION.md
 */

export type Fepr1SourceVerdict =
  | "canonical"
  | "helper_non_canonical"
  | "legacy_leftover"
  | "unsupported"
  | "excluded_wrong_domain";

export type Fepr1CandidateSourceId =
  | "employee_payment_run_batch"
  | "vendor_payment_runs"
  | "finance_payments"
  | "salary_records"
  | "pay_grades_collective_agreements"
  | "planning_entries_assignments"
  | "project_cost_forecast_assignment_rate_mappings";

export type Fepr1CandidateSourceRow = {
  id: Fepr1CandidateSourceId;
  verdict: Fepr1SourceVerdict;
};

export type Fepr1ReadinessLevel = "canonical_foundation_fepr2_active";

export type EmployeePaymentRunVisibilityFoundation = {
  foundation_id: "FEPR1";
  readiness: Fepr1ReadinessLevel;
  canonical_employee_payment_run_tables: readonly ["employee_payment_runs", "employee_payment_run_items"];
  candidate_sources: readonly Fepr1CandidateSourceRow[];
};

const CANDIDATE_SOURCES: readonly Fepr1CandidateSourceRow[] = [
  { id: "employee_payment_run_batch", verdict: "canonical" },
  { id: "vendor_payment_runs", verdict: "excluded_wrong_domain" },
  { id: "finance_payments", verdict: "excluded_wrong_domain" },
  { id: "salary_records", verdict: "legacy_leftover" },
  { id: "pay_grades_collective_agreements", verdict: "legacy_leftover" },
  { id: "planning_entries_assignments", verdict: "excluded_wrong_domain" },
  { id: "project_cost_forecast_assignment_rate_mappings", verdict: "excluded_wrong_domain" },
] as const;

export function buildEmployeePaymentRunVisibilityFoundation(): EmployeePaymentRunVisibilityFoundation {
  return {
    foundation_id: "FEPR1",
    readiness: "canonical_foundation_fepr2_active",
    canonical_employee_payment_run_tables: ["employee_payment_runs", "employee_payment_run_items"],
    candidate_sources: CANDIDATE_SOURCES,
  };
}
