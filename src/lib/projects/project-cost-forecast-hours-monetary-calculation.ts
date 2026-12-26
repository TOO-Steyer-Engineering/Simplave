/**
 * PLCA1 P6 — Getrennte monetäre Stunden-Rechenschicht (PCAF_HOURS_P6), nicht PCAF2/PCAF_HOURS_P4.
 * PLCA1 P9 — FX-Layer: zusätzlich zur unveränderten P6-Primärsumme (nur gleiche Währung).
 *
 * @see docs/projects/PLCA1_P6_HOURS_MONETIZATION_DECISION_AND_FOUNDATION.md
 */

import type { PlanningAssignmentInputRow } from "@/lib/projects/project-cost-forecast-input-read-model";
import { convertMinorUsingMajorRate, pickTenantFxRate } from "@/lib/projects/project-cost-forecast-fx-conversion";
import type { TenantForecastExchangeRateRow } from "@/lib/projects/tenant-forecast-exchange-rates-read-model";

export type HoursMonetaryExchangeBasis =
  | { source: "none_configured"; conversion_available: false }
  | {
      source: "tenant_forecast_exchange_rates";
      conversion_available: true;
      valuation_as_of: string;
    };

export type HoursMonetaryCurrencyContract = {
  hourly_rate_minor_basis: "pcar1_row_currency_code";
  primary_display_currency_code: string;
  exchange_basis: HoursMonetaryExchangeBasis;
};

export type HoursMonetaryFxLayerResult = {
  valuation_as_of: string;
  rate_lookup_source: "tenant_forecast_exchange_rates" | "none";
  /** Summe der erfolgreich nach Primärwährung umgerechneten Fremdwährungs-Zellen (Minor, Primär). */
  total_converted_foreign_to_primary_minor: bigint;
  converted_foreign_cell_count: number;
  /** Fremdwährungs-Zelle mit Basisbetrag, aber ohne passenden Kurs zum Stichtag. */
  fx_unavailable_foreign_cell_count: number;
};

export type HoursMonetaryForecastCalculationResult = {
  foundation_id: "PCAF_HOURS_P6";
  primary_currency_code: string;
  currency_contract: HoursMonetaryCurrencyContract;
  fx_layer: HoursMonetaryFxLayerResult;
  total_monetized_minor: bigint;
  monetized_cell_count: number;
  monetary_uncovered_cell_count: number;
  skipped_hours_uncovered_cell_count: number;
  /**
   * Zellen mit monetärem Basisbetrag in einer Währung ≠ Primärwährung (P6-Primärsumme zählt sie nicht).
   * PLCA1 P9: bei vorhandenem Kurs zusätzlich in fx_layer umgerechnet.
   */
  wrong_currency_cell_count: number;
};

export type BuildHoursMonetaryForecastOptions = {
  fxRates?: readonly TenantForecastExchangeRateRow[] | null;
  /** Stichtag für FX-Lookup (ISO Datum), typisch Ende der Planungsperiode. */
  fxValuationAsOf?: string | null;
};

export function buildHoursMonetaryForecastCalculation(
  assignments: readonly PlanningAssignmentInputRow[],
  primaryCurrency: string,
  options?: BuildHoursMonetaryForecastOptions
): HoursMonetaryForecastCalculationResult {
  const cur = primaryCurrency.trim().toUpperCase();
  const fxRows = options?.fxRates ?? null;
  const asOf = (options?.fxValuationAsOf ?? "").trim();
  const fxActive = fxRows != null && fxRows.length > 0 && asOf !== "";

  let total = BigInt(0);
  let monetized = 0;
  let monetaryUncovered = 0;
  let skippedHours = 0;
  let wrongCurrency = 0;

  let convertedSum = BigInt(0);
  let convertedCount = 0;
  let fxUnavailable = 0;

  for (const row of assignments) {
    const m = row.hours_monetary_resolution;
    if (m.kind === "skipped_hours_uncovered") {
      skippedHours += 1;
      continue;
    }
    if (m.kind === "monetary_uncovered") {
      monetaryUncovered += 1;
      continue;
    }
    if (m.currency_code !== cur) {
      wrongCurrency += 1;
      if (fxActive) {
        const picked = pickTenantFxRate(fxRows!, m.currency_code, cur, asOf);
        if (picked != null) {
          convertedSum += convertMinorUsingMajorRate(m.cell_minor, m.currency_code, cur, picked.rate_major_to_per_from_major);
          convertedCount += 1;
        } else {
          fxUnavailable += 1;
        }
      } else {
        fxUnavailable += 1;
      }
      continue;
    }
    monetized += 1;
    total += m.cell_minor;
  }

  const exchange_basis: HoursMonetaryExchangeBasis = fxActive
    ? { source: "tenant_forecast_exchange_rates", conversion_available: true, valuation_as_of: asOf }
    : { source: "none_configured", conversion_available: false };

  const fx_layer: HoursMonetaryFxLayerResult = {
    valuation_as_of: asOf || "—",
    rate_lookup_source: fxActive ? "tenant_forecast_exchange_rates" : "none",
    total_converted_foreign_to_primary_minor: convertedSum,
    converted_foreign_cell_count: convertedCount,
    fx_unavailable_foreign_cell_count: fxUnavailable,
  };

  return {
    foundation_id: "PCAF_HOURS_P6",
    primary_currency_code: cur,
    currency_contract: {
      hourly_rate_minor_basis: "pcar1_row_currency_code",
      primary_display_currency_code: cur,
      exchange_basis,
    },
    fx_layer,
    total_monetized_minor: total,
    monetized_cell_count: monetized,
    monetary_uncovered_cell_count: monetaryUncovered,
    skipped_hours_uncovered_cell_count: skippedHours,
    wrong_currency_cell_count: wrongCurrency,
  };
}
