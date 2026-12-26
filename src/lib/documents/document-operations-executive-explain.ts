/**
 * P43l: Explainability helpers for executive reasoning, risk drivers, and delta narratives.
 */

import type { HealthSlice } from "./document-operations-executive-types";

export function buildExecutiveReasoningSummary(slices: HealthSlice[]): string[] {
  const critical = slices.filter((s) => s.severity === "critical");
  const warning = slices.filter((s) => s.severity === "warning");
  const lines: string[] = [];
  if (critical.length > 0) lines.push(`Critical: ${critical.map((s) => s.dimension).join(", ")}`);
  if (warning.length > 0) lines.push(`Warning: ${warning.map((s) => s.dimension).join(", ")}`);
  return lines;
}

export function summarizePortfolioRiskDrivers(slices: HealthSlice[]): string[] {
  return slices
    .filter((s) => s.severity === "critical" || s.severity === "warning")
    .map((s) => `${s.dimension}: ${s.value}`)
    .slice(0, 10);
}

export function formatExecutiveDeltaNarrative(
  deltas: Array<{ metric: string; live: number; scenario: number; delta: number }>
): string[] {
  return deltas
    .filter((d) => d.delta !== 0)
    .map((d) => {
      const sign = d.delta >= 0 ? "+" : "";
      return `${d.metric}: ${d.live} → ${d.scenario} (${sign}${d.delta})`;
    });
}
