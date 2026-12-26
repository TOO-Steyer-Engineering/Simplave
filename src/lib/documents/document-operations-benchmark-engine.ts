/**
 * P43t: Pure helpers for health index computation, maturity scoring, snapshot comparison, and badges.
 */

import type {
  OperationBenchmarkProfile,
  OperationHealthSnapshot,
  HealthIndexDto,
  MaturityDomainDto,
  HealthSnapshotComparisonDto,
  BenchmarkBadge,
} from "./document-operations-benchmark-types";

const DOMAIN_LABELS: Record<string, string> = {
  service_discipline: "Service discipline",
  governance_hygiene: "Governance hygiene",
  control_posture: "Control posture",
  communication_responsiveness: "Communication responsiveness",
  remediation_effectiveness: "Remediation effectiveness",
  optimization_readiness: "Optimization readiness",
};

export function computeOperationalHealthIndices(
  profile: OperationBenchmarkProfile,
  inputs: {
    serviceObligationMet?: number;
    serviceObligationTotal?: number;
    governanceFindings?: number;
    controlFindingCount?: number;
    communicationResponseRate?: number;
    remediationProgress?: number;
    optimizationPosture?: number;
  }
): HealthIndexDto[] {
  const weights = (profile.domainWeights as Record<string, number>) ?? {};
  const indices: HealthIndexDto[] = [];

  const serviceScore =
    (inputs.serviceObligationTotal ?? 0) > 0
      ? ((inputs.serviceObligationMet ?? 0) / (inputs.serviceObligationTotal ?? 1)) * 100
      : 50;
  indices.push({
    domain: "service_discipline",
    score: serviceScore,
    weight: weights.service_discipline ?? 1,
    label: DOMAIN_LABELS.service_discipline ?? "Service discipline",
  });

  const governanceScore = Math.max(0, 100 - (inputs.governanceFindings ?? 0) * 5);
  indices.push({
    domain: "governance_hygiene",
    score: governanceScore,
    weight: weights.governance_hygiene ?? 1,
    label: DOMAIN_LABELS.governance_hygiene ?? "Governance hygiene",
  });

  const controlScore = Math.max(0, 100 - (inputs.controlFindingCount ?? 0) * 3);
  indices.push({
    domain: "control_posture",
    score: controlScore,
    weight: weights.control_posture ?? 1,
    label: DOMAIN_LABELS.control_posture ?? "Control posture",
  });

  indices.push({
    domain: "communication_responsiveness",
    score: inputs.communicationResponseRate ?? 50,
    weight: weights.communication_responsiveness ?? 1,
    label: DOMAIN_LABELS.communication_responsiveness ?? "Communication responsiveness",
  });

  indices.push({
    domain: "remediation_effectiveness",
    score: inputs.remediationProgress ?? 50,
    weight: weights.remediation_effectiveness ?? 1,
    label: DOMAIN_LABELS.remediation_effectiveness ?? "Remediation effectiveness",
  });

  indices.push({
    domain: "optimization_readiness",
    score: inputs.optimizationPosture ?? 50,
    weight: weights.optimization_readiness ?? 1,
    label: DOMAIN_LABELS.optimization_readiness ?? "Optimization readiness",
  });

  return indices;
}

export function computeOperationalMaturityScore(indices: HealthIndexDto[]): number {
  if (indices.length === 0) return 0;
  const totalWeight = indices.reduce((s, i) => s + i.weight, 0);
  if (totalWeight === 0) return 0;
  const weighted = indices.reduce((s, i) => s + i.score * i.weight, 0);
  return Math.round(weighted / totalWeight);
}

export function summarizeBenchmarkDomains(indices: HealthIndexDto[]): MaturityDomainDto[] {
  return indices.map((i) => ({
    domain: i.domain,
    score: i.score,
    driverCount: 1,
    label: i.label,
  }));
}

export function compareHealthSnapshots(
  previous: OperationHealthSnapshot,
  current: OperationHealthSnapshot
): HealthSnapshotComparisonDto[] {
  const prevPayload = (previous.scorePayload as Record<string, number>) ?? {};
  const currPayload = (current.scorePayload as Record<string, number>) ?? {};
  const domains = [...new Set([...Object.keys(prevPayload), ...Object.keys(currPayload)])];
  return domains.map((d) => {
    const prev = prevPayload[d] ?? 0;
    const curr = currPayload[d] ?? 0;
    const delta = curr - prev;
    let trend: "up" | "down" | "stable" = "stable";
    if (delta > 0) trend = "up";
    else if (delta < 0) trend = "down";
    return { domain: d, previousScore: prev, currentScore: curr, delta, trend };
  });
}

export function indicesFromScorePayload(
  payload: Record<string, unknown>,
  profile: OperationBenchmarkProfile
): HealthIndexDto[] {
  const weights = (profile.domainWeights as Record<string, number>) ?? {};
  const indices: HealthIndexDto[] = [];
  for (const [domain, score] of Object.entries(payload)) {
    if (domain.startsWith("_") || typeof score !== "number") continue;
    indices.push({
      domain,
      score,
      weight: weights[domain] ?? 1,
      label: DOMAIN_LABELS[domain] ?? domain,
    });
  }
  return indices;
}

export function computeBenchmarkBadge(
  score: number,
  comparison?: HealthSnapshotComparisonDto[]
): BenchmarkBadge {
  if (score >= 80) return "healthy";
  if (score >= 60) {
    const improving = comparison?.some((c) => c.trend === "up");
    return improving ? "improving" : "attention";
  }
  return "critical";
}
