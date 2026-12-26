/**
 * P43t: View models for scorecards, trend widgets, maturity cards, and executive summary sections.
 */

import type { HealthIndexDto, MaturityDomainDto, HealthSnapshotComparisonDto } from "./document-operations-benchmark-types";
import { computeOperationalMaturityScore, computeBenchmarkBadge } from "./document-operations-benchmark-engine";
import { buildBenchmarkReasoningSummary, summarizeMaturityDrivers } from "./document-operations-benchmark-explain";

export type ScorecardViewModel = {
  totalScore: number;
  badge: string;
  domainScores: Array<{ domain: string; score: number; label: string }>;
};

export type TrendWidgetViewModel = {
  comparisons: Array<{ domain: string; delta: number; trend: string; label: string }>;
};

export type MaturityCardViewModel = {
  domain: string;
  score: number;
  label: string;
  driverSummary: string;
};

export type ExecutiveBenchmarkSummaryViewModel = {
  totalScore: number;
  badge: string;
  reasoningLines: string[];
  maturityDriverLines: string[];
};

export function mapToScorecard(
  indices: HealthIndexDto[],
  comparison?: HealthSnapshotComparisonDto[]
): ScorecardViewModel {
  const totalScore = computeOperationalMaturityScore(indices);
  const badge = computeBenchmarkBadge(totalScore, comparison);
  return {
    totalScore,
    badge,
    domainScores: indices.map((i) => ({ domain: i.domain, score: i.score, label: i.label })),
  };
}

export function mapToTrendWidget(comparison: HealthSnapshotComparisonDto[]): TrendWidgetViewModel {
  return {
    comparisons: comparison.map((c) => ({
      domain: c.domain,
      delta: c.delta,
      trend: c.trend,
      label: c.domain,
    })),
  };
}

export function mapToMaturityCard(domain: MaturityDomainDto): MaturityCardViewModel {
  return {
    domain: domain.domain,
    score: domain.score,
    label: domain.label,
    driverSummary: `${domain.driverCount} driver(s)`,
  };
}

export function mapToExecutiveBenchmarkSummary(
  indices: HealthIndexDto[],
  domains: MaturityDomainDto[]
): ExecutiveBenchmarkSummaryViewModel {
  const totalScore = computeOperationalMaturityScore(indices);
  const badge = computeBenchmarkBadge(totalScore);
  const reasoningLines = buildBenchmarkReasoningSummary(indices, totalScore);
  const maturityDriverLines = summarizeMaturityDrivers(domains);
  return {
    totalScore,
    badge,
    reasoningLines,
    maturityDriverLines,
  };
}
