/**
 * PCAD1 — Assignment-basierte Monetarisierungs-/Treiber-Foundation für Projects Cost Forecast.
 *
 * Repo-Audit: Keine kanonische Zeile-für-Zeile-Zuordnung zwischen `planning_entries` und Tarifen;
 * `system_planning_types` ohne Monetärspalten. Daher: **Klassifikation + Mengen-Treiber** (Zählungen),
 * keine Payroll-/Gehalts-Multiplikation.
 *
 * @see docs/projects/PCAD1_PROJECTS_COST_FORECAST_ASSIGNMENT_MONETIZATION_DRIVER_FOUNDATION.md
 */

import type { PlanningAssignmentInputRow, ProjectCostForecastInputContext } from "@/lib/projects/project-cost-forecast-input-read-model";

/** Entspricht monetarisierbar / teilweise / nicht — ohne fingierte €-Outputs. */
export type AssignmentDriverTier = "monetizable" | "partial" | "non_monetizable";

export type AssignmentDriverStaticRow = {
  id: "calendar_cells" | "fpbf_project" | "planning_catalog" | "hr_payroll";
  tier: AssignmentDriverTier;
};

/** Feste Einordnung der Signalquellen (keine DB für Mapping-Konfiguration). */
export const ASSIGNMENT_DRIVER_STATIC_ROWS: readonly AssignmentDriverStaticRow[] = [
  { id: "calendar_cells", tier: "non_monetizable" },
  { id: "fpbf_project", tier: "partial" },
  { id: "planning_catalog", tier: "non_monetizable" },
  { id: "hr_payroll", tier: "non_monetizable" },
] as const;

export type AssignmentVolumeByPlanningType = {
  /** Stabiler Schlüssel für Sortierung/Tests */
  key: string;
  /** Anzeige-Label (Planungstyp oder Fallback) */
  label: string;
  entry_count: number;
};

export function aggregateAssignmentVolumeByPlanningType(
  rows: readonly PlanningAssignmentInputRow[]
): AssignmentVolumeByPlanningType[] {
  const m = new Map<string, { label: string; count: number }>();
  for (const r of rows) {
    const label = r.planning_type_label != null && r.planning_type_label.trim() !== "" ? r.planning_type_label.trim() : "—";
    const tk = r.type_kind ?? "null";
    const key = `${label}\0${tk}`;
    const cur = m.get(key);
    if (cur) {
      cur.count += 1;
    } else {
      m.set(key, { label, count: 1 });
    }
  }
  return [...m.entries()]
    .map(([k, v]) => ({
      key: k,
      label: v.label,
      entry_count: v.count,
    }))
    .sort((a, b) => b.entry_count - a.entry_count || a.label.localeCompare(b.label));
}

export type ProjectCostForecastAssignmentDriverFoundation = {
  period_date_from: string;
  period_date_to: string;
  has_active_plan_scenario: boolean;
  static_rows: readonly AssignmentDriverStaticRow[];
  volume_by_planning_type: AssignmentVolumeByPlanningType[];
  /** Kein Tarif-Engine-Lauf — nur Klassifikation und Treibermengen. */
  calculation_mode: "classification_only";
};

export function buildAssignmentDriverFoundation(
  inputCtx: ProjectCostForecastInputContext,
  hasActivePlanScenario: boolean
): ProjectCostForecastAssignmentDriverFoundation {
  return {
    period_date_from: inputCtx.date_from,
    period_date_to: inputCtx.date_to,
    has_active_plan_scenario: hasActivePlanScenario,
    static_rows: ASSIGNMENT_DRIVER_STATIC_ROWS,
    volume_by_planning_type: aggregateAssignmentVolumeByPlanningType(inputCtx.planning_assignments),
    calculation_mode: "classification_only",
  };
}
