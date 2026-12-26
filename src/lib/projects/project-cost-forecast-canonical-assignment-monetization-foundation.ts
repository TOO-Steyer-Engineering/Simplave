/**
 * PCAF1 — Kanonische Assignment-Monetarisierungs-Foundation (typisiert, keine Payroll-/Zahlungslauf-Wahrheit).
 *
 * Definiert Priorität monetärer Quellen und Support/Fallback/Unresolved-Pfade für spätere Forecast-Umrechnung.
 * Keine vollständige Tarif-Engine; stabile Brücke zum nächsten Mapping-/Rate-Block.
 *
 * @see docs/projects/PCAF1_PROJECTS_CANONICAL_ASSIGNMENT_MONETIZATION_FOUNDATION.md
 */

/** Monetäre Quelle in Prioritätsreihenfolge (Index 0 = höchste Priorität). */
export type CanonicalMonetarySourceId =
  | "fpbf_plan_lines_project_scenario"
  | "fpbf_plan_lines_cost_center_split"
  | "planning_assignment_day_cells_quantity"
  | "system_planning_types_catalog"
  | "hr_employment_rates_unwired";

export type MonetizationPathSupportState =
  | "primary"
  | "fallback"
  | "unsupported"
  | "unresolved"
  | "excluded";

/** Kanonische Mengeneinheit für Zuweisungssignale (Repo-Realität: ein Kalenderzelle ≈ ein Arbeitstag, keine Stunden-Spalte). */
export type CanonicalAssignmentQuantityBasis = "day_assignment_cells_count";

export type CanonicalMonetarySourceRow = {
  id: CanonicalMonetarySourceId;
  /** Position in der kanonischen Prioritätsliste (1-basiert). */
  priority_rank: number;
  support_state: MonetizationPathSupportState;
};

/** Feste Prioritätsreihenfolge — explizit codiert, nicht versteckt in UI-Text. */
export const CANONICAL_MONETARY_SOURCE_PRIORITY_ORDER: readonly CanonicalMonetarySourceId[] = [
  "fpbf_plan_lines_project_scenario",
  "fpbf_plan_lines_cost_center_split",
  "planning_assignment_day_cells_quantity",
  "system_planning_types_catalog",
  "hr_employment_rates_unwired",
] as const;

function rankForId(id: CanonicalMonetarySourceId): number {
  const i = CANONICAL_MONETARY_SOURCE_PRIORITY_ORDER.indexOf(id);
  return i >= 0 ? i + 1 : 0;
}

function supportStateForId(id: CanonicalMonetarySourceId): MonetizationPathSupportState {
  switch (id) {
    case "fpbf_plan_lines_project_scenario":
      return "primary";
    case "fpbf_plan_lines_cost_center_split":
      return "fallback";
    case "planning_assignment_day_cells_quantity":
      return "unsupported";
    case "system_planning_types_catalog":
      return "unsupported";
    case "hr_employment_rates_unwired":
      return "excluded";
  }
}

export function buildCanonicalMonetarySourceRows(): readonly CanonicalMonetarySourceRow[] {
  return CANONICAL_MONETARY_SOURCE_PRIORITY_ORDER.map((id) => ({
    id,
    priority_rank: rankForId(id),
    support_state: supportStateForId(id),
  }));
}

export type CanonicalAssignmentMonetizationUnresolvedNote = {
  id: "assignment_times_rate_mapping";
  support_state: "unresolved";
};

export type CanonicalAssignmentMonetizationFoundation = {
  /** Nicht Payroll, kein Zahlungslauf — Planungs-Monetarisierung. */
  foundation_label: "canonical_assignment_monetization_foundation";
  quantity_basis: CanonicalAssignmentQuantityBasis;
  quantity_basis_note: "one_cell_per_employee_day_no_hours_column";
  source_rows: readonly CanonicalMonetarySourceRow[];
  /** Explizit: direkte € aus Zuweisung × Tarif erst nach Mapping-Block. */
  unresolved_notes: readonly CanonicalAssignmentMonetizationUnresolvedNote[];
};

export function buildCanonicalAssignmentMonetizationFoundation(): CanonicalAssignmentMonetizationFoundation {
  return {
    foundation_label: "canonical_assignment_monetization_foundation",
    quantity_basis: "day_assignment_cells_count",
    quantity_basis_note: "one_cell_per_employee_day_no_hours_column",
    source_rows: buildCanonicalMonetarySourceRows(),
    unresolved_notes: [{ id: "assignment_times_rate_mapping", support_state: "unresolved" }],
  };
}

export type MonetizationReadinessInputs = {
  has_active_plan_scenario: boolean;
  plan_line_count: number;
  assignment_cell_count: number;
};

export type MonetizationReadinessLevel = "ready_primary_basis" | "partial_fallback_only" | "no_plan_context";

/**
 * Kompakte Readiness für UI — rein aus Zählerkontext, keine DB.
 */
export function computeMonetizationReadinessSummary(input: MonetizationReadinessInputs): MonetizationReadinessLevel {
  if (input.has_active_plan_scenario && input.plan_line_count > 0) {
    return "ready_primary_basis";
  }
  if (input.has_active_plan_scenario || input.plan_line_count > 0) {
    return "partial_fallback_only";
  }
  return "no_plan_context";
}
