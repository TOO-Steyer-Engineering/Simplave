/**
 * PCAF2 — Erste echte zuweisungsbasierte Forecast-Berechnung auf kanonischer Tarifbasis (PCRF1/PCAR1).
 *
 * Formel: Summe über alle Planungs-Zuweisungszellen (jeweils Menge = 1 Tag) × aufgelöster Tagessatz
 * (Minor-Einheiten in der Primärwährung des Forecasts), wobei die Tarifauflösung strikt der PCAR1-Priorität
 * folgt (keine Payroll-, HR- oder Finance-Ist-Quellen).
 *
 * Ausgeschlossen von der monetären Summe: Zellen mit konfiguriertem Satz in anderer Währung als Primärwährung;
 * unaufgelöste Zellen (kein Mapping, kein Fallback).
 *
 * @see docs/projects/PCAF2_PROJECTS_ASSIGNMENT_BASED_FORECAST_CALCULATION_ON_CANONICAL_TARIFF_BASIS.md
 */

import type { PlanningAssignmentInputRow, ProjectCostForecastInputContext } from "@/lib/projects/project-cost-forecast-input-read-model";
import type { ProjectCostForecastCalculationResult } from "@/lib/projects/project-cost-forecast-calculation";
import type { ProjectCostForecastAssignmentRateMappingRow } from "@/lib/projects/project-cost-forecast-assignment-rate-mapping-read-model";
import {
  computeFpbfBlendedPerDay,
  buildSystemTypeMap,
  projectDefaultRow,
  resolveAssignmentCellToRateMinor,
} from "@/lib/projects/project-cost-forecast-assignment-rate-mapping-foundation";

export type AssignmentBasedForecastCalculationResult = {
  foundation_id: "PCAF2";
  quantity_unit: "planning_day_cell";
  /** Eine Zelle = ein Kalendertag mit Zuweisung; Menge pro Zelle = 1 für die Multiplikation. */
  quantity_per_cell: 1;
  formula_id: "sum_over_cells_of_resolved_rate_minor";
  primary_currency_code: string;
  total_monetized_minor_same_currency: bigint;
  breakdown_minor_same_currency: {
    from_configured_system_planning_type: bigint;
    from_configured_project_default: bigint;
    from_fpbf_blended_fallback: bigint;
  };
  coverage: {
    total_assignment_cells: number;
    monetized_cell_count: number;
    excluded_wrong_currency_cell_count: number;
    excluded_unresolved_cell_count: number;
    /** 0–100, gerundet; 0 wenn keine Zellen. */
    monetized_share_percent: number;
  };
  tariff_resolution: "pcar1_priority_same_as_pcrf1_canonical_table";
};

function sharePercent(monetized: number, total: number): number {
  if (total <= 0 || monetized <= 0) return 0;
  return Math.round((100 * monetized) / total);
}

export function buildAssignmentBasedForecastCalculation(
  inputCtx: ProjectCostForecastInputContext,
  forecastCalculation: ProjectCostForecastCalculationResult,
  mappingRows: readonly ProjectCostForecastAssignmentRateMappingRow[]
): AssignmentBasedForecastCalculationResult {
  const totals = forecastCalculation.forecast_totals_by_currency;
  const primaryCurrency = totals.length > 0 ? totals[0].currency_code : "EUR";

  const systemMap = buildSystemTypeMap(mappingRows);
  const def = projectDefaultRow(mappingRows);
  const blended = computeFpbfBlendedPerDay(forecastCalculation, inputCtx.planning_entry_count);

  let sumSystem = BigInt(0);
  let sumDefault = BigInt(0);
  let sumFallback = BigInt(0);
  let monetized = 0;
  let wrongCur = 0;
  let unresolved = 0;

  const rows: readonly PlanningAssignmentInputRow[] = inputCtx.planning_assignments;
  for (const row of rows) {
    const out = resolveAssignmentCellToRateMinor(row, primaryCurrency, systemMap, def, blended);
    if (out.tag === "wrong_currency") {
      wrongCur += 1;
      continue;
    }
    if (out.tag === "unresolved") {
      unresolved += 1;
      continue;
    }
    monetized += 1;
    if (out.tag === "resolved_system") {
      sumSystem += out.minor;
      continue;
    }
    if (out.tag === "resolved_default") {
      sumDefault += out.minor;
      continue;
    }
    sumFallback += out.minor;
  }

  const totalMinor = sumSystem + sumDefault + sumFallback;
  const totalCells = rows.length;

  return {
    foundation_id: "PCAF2",
    quantity_unit: "planning_day_cell",
    quantity_per_cell: 1,
    formula_id: "sum_over_cells_of_resolved_rate_minor",
    primary_currency_code: primaryCurrency,
    total_monetized_minor_same_currency: totalMinor,
    breakdown_minor_same_currency: {
      from_configured_system_planning_type: sumSystem,
      from_configured_project_default: sumDefault,
      from_fpbf_blended_fallback: sumFallback,
    },
    coverage: {
      total_assignment_cells: totalCells,
      monetized_cell_count: monetized,
      excluded_wrong_currency_cell_count: wrongCur,
      excluded_unresolved_cell_count: unresolved,
      monetized_share_percent: sharePercent(monetized, totalCells),
    },
    tariff_resolution: "pcar1_priority_same_as_pcrf1_canonical_table",
  };
}
