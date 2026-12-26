/**
 * P43t: Helpers for benchmark reasoning summaries, maturity drivers, and health index narratives.
 */

import type { HealthIndexDto, MaturityDomainDto, HealthSnapshotComparisonDto } from "./document-operations-benchmark-types";

export function buildBenchmarkReasoningSummary(
  indices: HealthIndexDto[],
  totalScore: number
): string[] {
  const lines: string[] = [];
  lines.push(`Overall maturity score: ${totalScore}/100`);
  const low = indices.filter((i) => i.score < 60);
  if (low.length > 0) {
    lines.push(`Domains needing attention: ${low.map((i) => i.label).join(", ")}`);
  }
  const high = indices.filter((i) => i.score >= 80);
  if (high.length > 0) {
    lines.push(`Strong domains: ${high.map((i) => i.label).join(", ")}`);
  }
  return lines;
}

export function summarizeMaturityDrivers(domains: MaturityDomainDto[]): string[] {
  return domains.map((d) => `${d.label}: ${d.score}/100 (${d.driverCount} driver(s))`);
}

export function formatHealthIndexNarrative(
  comparison: HealthSnapshotComparisonDto[]
): string[] {
  return comparison.map((c) => {
    const trendStr = c.trend === "up" ? "↑" : c.trend === "down" ? "↓" : "→";
    return `${c.domain}: ${c.previousScore} → ${c.currentScore} (${trendStr} ${Math.abs(c.delta)})`;
  });
}
