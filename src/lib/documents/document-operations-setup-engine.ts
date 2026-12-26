/**
 * OPS_OPTIONAL_SETUP_03: Pure helpers for starter packages, setup steps,
 * readiness summaries, blocker detection, and setup badge.
 */

import type {
  OperationStarterPackage,
  SetupStep,
  SetupStepState,
  RecommendationSummary,
  CompatibilityFinding,
} from "./document-operations-setup-types";

export function recommendOperationalStarterPackages(
  packages: OperationStarterPackage[],
  context: { adoptionProgress?: number; certificationPassed?: boolean; baselineCount?: number }
): RecommendationSummary[] {
  return packages.map((p) => {
    const reasons: string[] = [];
    let score = 50;
    if (context.adoptionProgress !== undefined && context.adoptionProgress < 50) {
      reasons.push("low_adoption");
      score += 10;
    }
    if (context.certificationPassed) {
      reasons.push("certification_done");
      score -= 20;
    }
    if (context.baselineCount !== undefined && context.baselineCount === 0) {
      reasons.push("no_baselines");
      score += 15;
    }
    return {
      packageId: p.id,
      packageCode: p.code,
      packageName: p.name,
      matchScore: Math.min(100, Math.max(0, score)),
      reasonKeys: reasons,
    };
  });
}

export function buildTenantSetupSteps(
  steps: Array<{ id: string; stepKey: string; state: SetupStepState; order: number; dependsOn?: string[] }>
): SetupStep[] {
  return steps
    .map((s) => ({ ...s, dependsOn: s.dependsOn ?? [] }))
    .sort((a, b) => a.order - b.order);
}

export function summarizeSetupReadiness(
  steps: SetupStep[]
): { completedCount: number; totalCount: number; blockedCount: number } {
  const completed = steps.filter((s) => s.state === "completed").length;
  const blocked = steps.filter((s) => s.state === "not_started" && steps.some((d) => d.dependsOn.includes(s.id))).length;
  return { completedCount: completed, totalCount: steps.length, blockedCount: blocked };
}

export function detectSetupBlockers(steps: SetupStep[]): string[] {
  return steps
    .filter((s) => s.state === "not_started")
    .filter((s) => {
      const deps = steps.filter((d) => s.dependsOn.includes(d.id));
      return deps.length > 0 && deps.some((d) => d.state !== "completed");
    })
    .map((s) => s.stepKey);
}

export function computeSetupBadge(
  readiness: { completedCount: number; totalCount: number }
): "not_started" | "in_progress" | "ready" {
  if (readiness.completedCount === 0) return "not_started";
  if (readiness.completedCount >= readiness.totalCount) return "ready";
  return "in_progress";
}

export function checkPackageCompatibility(
  pkg: OperationStarterPackage,
  existingBaselineIds: string[]
): CompatibilityFinding[] {
  const findings: CompatibilityFinding[] = [];
  const overlap = pkg.baselineIds.filter((id) => existingBaselineIds.includes(id));
  if (overlap.length === pkg.baselineIds.length) {
    findings.push({ packageId: pkg.id, findingType: "compatible", messageKey: "compatible" });
  } else if (overlap.length > 0) {
    findings.push({ packageId: pkg.id, findingType: "partial", messageKey: "partial_overlap" });
  } else {
    findings.push({ packageId: pkg.id, findingType: "blocked", messageKey: "no_overlap" });
  }
  return findings;
}
