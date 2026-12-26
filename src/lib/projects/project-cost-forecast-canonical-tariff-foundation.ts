/**
 * PCRF1 — Kanonische Forecast-Tarif-Foundation für Projects Cost Forecast.
 *
 * Formalisiert die Architektur: welche Quellen tragen kanonische Tarifwahrheit, welche sind
 * Override, Fallback, Legacy-Leftover oder ausgeschlossen. Kein Payroll, kein Zahlungslauf.
 *
 * Audit-Ergebnis (hartcodiert, da repo-basiert):
 *   - Kanonischer Default-Layer: PCAR1-Tabelle (`project_cost_forecast_assignment_rate_mappings`)
 *   - Override: system_planning_type-spezifische Zeilen innerhalb PCAR1
 *   - Fallback-Kontext: FPBF1-Blend pro Zuweisungstag (Plan ÷ Zellen, kein Tarif)
 *   - Klassifikation-only: system_planning_types (Labels, kein rate-Feld)
 *   - Legacy-Leftover: pay_grades, salary_records, collective_agreements (HR-Payroll, nicht verdrahtet)
 *   - Ausgeschlossen: contract_types pay_type, salary_adjustments, Finance-Ist
 *
 * @see docs/projects/PCRF1_PROJECTS_CANONICAL_FORECAST_RATE_TARIFF_FOUNDATION.md
 */

export type TariffSourceVerdict =
  | "canonical_default"
  | "canonical_override"
  | "fallback_context"
  | "classification_only"
  | "legacy_leftover"
  | "excluded";

export type TariffSourceId =
  | "pcar1_project_default"
  | "pcar1_system_planning_type"
  | "fpbf_blended_per_day"
  | "system_planning_types_catalog"
  | "hr_pay_grades"
  | "hr_salary_records"
  | "hr_collective_agreements"
  | "hr_contract_types_pay"
  | "finance_actuals_ap";

export type TariffSourceRow = {
  id: TariffSourceId;
  verdict: TariffSourceVerdict;
  priority_rank: number;
  migration_status: "active" | "not_applicable" | "fenced_off";
};

export const TARIFF_SOURCE_ROWS: readonly TariffSourceRow[] = [
  { id: "pcar1_project_default", verdict: "canonical_default", priority_rank: 1, migration_status: "active" },
  { id: "pcar1_system_planning_type", verdict: "canonical_override", priority_rank: 2, migration_status: "active" },
  { id: "fpbf_blended_per_day", verdict: "fallback_context", priority_rank: 3, migration_status: "active" },
  { id: "system_planning_types_catalog", verdict: "classification_only", priority_rank: 4, migration_status: "not_applicable" },
  { id: "hr_pay_grades", verdict: "legacy_leftover", priority_rank: 5, migration_status: "fenced_off" },
  { id: "hr_salary_records", verdict: "legacy_leftover", priority_rank: 6, migration_status: "fenced_off" },
  { id: "hr_collective_agreements", verdict: "legacy_leftover", priority_rank: 7, migration_status: "fenced_off" },
  { id: "hr_contract_types_pay", verdict: "excluded", priority_rank: 8, migration_status: "fenced_off" },
  { id: "finance_actuals_ap", verdict: "excluded", priority_rank: 9, migration_status: "fenced_off" },
] as const;

export type TariffArchitectureReadiness = "canonical_layer_active" | "canonical_layer_empty" | "no_canonical_layer";

export type CanonicalForecastTariffFoundation = {
  foundation_id: "PCRF1";
  canonical_table: "project_cost_forecast_assignment_rate_mappings";
  canonical_rate_unit: "minor_per_planning_day_cell";
  source_rows: readonly TariffSourceRow[];
  architecture_readiness: TariffArchitectureReadiness;
  planning_types_role: "classification_only_no_rate_fields";
  legacy_handling: "fenced_off_not_migrated_to_forecast";
  future_assumption: "all_forecast_rate_logic_builds_on_pcar1_table_only";
};

export function computeTariffArchitectureReadiness(
  configuredMappingRowCount: number,
  fpbfBlendedAvailable: boolean
): TariffArchitectureReadiness {
  if (configuredMappingRowCount > 0) return "canonical_layer_active";
  if (fpbfBlendedAvailable) return "canonical_layer_empty";
  return "no_canonical_layer";
}

export function buildCanonicalForecastTariffFoundation(
  configuredMappingRowCount: number,
  fpbfBlendedAvailable: boolean
): CanonicalForecastTariffFoundation {
  return {
    foundation_id: "PCRF1",
    canonical_table: "project_cost_forecast_assignment_rate_mappings",
    canonical_rate_unit: "minor_per_planning_day_cell",
    source_rows: TARIFF_SOURCE_ROWS,
    architecture_readiness: computeTariffArchitectureReadiness(configuredMappingRowCount, fpbfBlendedAvailable),
    planning_types_role: "classification_only_no_rate_fields",
    legacy_handling: "fenced_off_not_migrated_to_forecast",
    future_assumption: "all_forecast_rate_logic_builds_on_pcar1_table_only",
  };
}
