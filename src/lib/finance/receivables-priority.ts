/**
 * Collections-Priorität (hoch/mittel/niedrig) – nachvollziehbare Regeln.
 * Siehe COLLECTIONS_PRIORITIZATION.md, gleiche Logik wie Receivables-Analytics.
 */

import type { OpenItemRow } from "./open-items-service";

export type PriorityBand = "high" | "medium" | "low";

const HIGH_AMOUNT_CENTS = 500_000; // 5.000 €

/** Hoch: kritisches Aging (61–90, 90+) oder offener Betrag ≥ 5.000 €. Mittel: überfällig, nicht Hoch. Niedrig: nicht überfällig. */
export function priorityBandForRow(row: OpenItemRow): PriorityBand {
  const criticalAging = row.aging_bucket === "61_90" || row.aging_bucket === "90_plus";
  const highAmount = row.open_amount_cents >= HIGH_AMOUNT_CENTS;
  if (criticalAging || highAmount) return "high";
  if (row.is_overdue) return "medium";
  return "low";
}

export type PriorityBandSummary = {
  band: PriorityBand;
  count: number;
  sumCents: number;
};

export function buildPriorityBandSummaries(items: OpenItemRow[]): PriorityBandSummary[] {
  const acc: Record<PriorityBand, { count: number; sumCents: number }> = {
    high: { count: 0, sumCents: 0 },
    medium: { count: 0, sumCents: 0 },
    low: { count: 0, sumCents: 0 },
  };
  for (const row of items) {
    const band = priorityBandForRow(row);
    acc[band].count += 1;
    acc[band].sumCents += row.open_amount_cents;
  }
  return (["high", "medium", "low"] as const).map((band) => ({
    band,
    count: acc[band].count,
    sumCents: acc[band].sumCents,
  }));
}
