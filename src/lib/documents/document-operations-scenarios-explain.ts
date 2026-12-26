/**
 * P43i: Explainability helpers for scenario reasoning, factor summaries, and delta breakdown formatting.
 */

import type { ScenarioDeltaSummary } from "./document-operations-scenarios-types";

export function buildScenarioReasoning(
  baselineKeys: string[],
  interventionKeys: string[]
): string[] {
  const lines: string[] = [];
  if (baselineKeys.length) lines.push(`Baseline: ${baselineKeys.join(", ")}`);
  if (interventionKeys.length) lines.push(`Interventions: ${interventionKeys.join(", ")}`);
  return lines;
}

export function summarizeScenarioFactors(config: Record<string, unknown>): string[] {
  return Object.entries(config).map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
}

export function formatScenarioDeltaBreakdown(deltas: ScenarioDeltaSummary[]): string[] {
  return deltas.map((d) => {
    const sign = d.delta >= 0 ? "+" : "";
    return `${d.metric}: ${d.baseline} → ${d.proposed} (${sign}${d.deltaPercent.toFixed(1)}%)`;
  });
}
