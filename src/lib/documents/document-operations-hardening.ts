/**
 * OPS_LATER_HARDENING_01: Pure helpers for runtime safety, idempotency risk,
 * fallback guidance, operational write risk classification, and production readiness.
 */

import type {
  HardeningFinding,
  FallbackState,
  ProductionReadinessCheck,
  RuntimeRiskClass,
} from "./document-operations-hardening-types";

export function summarizeRuntimeSafety(findings: HardeningFinding[]): {
  criticalCount: number;
  highCount: number;
  totalReviewed: number;
  gaps: string[];
} {
  const criticalCount = findings.filter((f) => f.riskClass === "critical").length;
  const highCount = findings.filter((f) => f.riskClass === "high").length;
  const totalReviewed = findings.length;
  const gaps: string[] = [];
  for (const f of findings) {
    if (!f.idempotencyReviewed && (f.riskClass === "critical" || f.riskClass === "high")) {
      gaps.push(`${f.workflowKey}: idempotency not reviewed`);
    }
    if (!f.retryProtected && f.writeFrequency === "high") {
      gaps.push(`${f.workflowKey}: retry protection missing`);
    }
    if (!f.degradedModeGuidance && f.riskClass === "critical") {
      gaps.push(`${f.workflowKey}: degraded-mode guidance missing`);
    }
  }
  return { criticalCount, highCount, totalReviewed, gaps };
}

export function detectIdempotencyRisk(findings: HardeningFinding[]): HardeningFinding[] {
  return findings.filter(
    (f) =>
      f.writeFrequency === "high" &&
      !f.idempotencyReviewed &&
      (f.riskClass === "critical" || f.riskClass === "high")
  );
}

export function buildFallbackGuidance(
  fallbacks: FallbackState[],
  workflowKey?: string
): FallbackState[] {
  const filtered = workflowKey
    ? fallbacks.filter((f) => f.workflowKey === workflowKey)
    : fallbacks;
  return filtered.filter((f) => f.userVisible);
}

export function classifyOperationalWriteRisk(
  writeFrequency: "high" | "medium" | "low",
  userImpact: "high" | "medium" | "low"
): RuntimeRiskClass {
  if (writeFrequency === "high" && userImpact === "high") return "critical";
  if (writeFrequency === "high" || userImpact === "high") return "high";
  if (writeFrequency === "medium" || userImpact === "medium") return "medium";
  return "low";
}

export function summarizeProductionReadiness(
  checks: ProductionReadinessCheck[]
): {
  passCount: number;
  failCount: number;
  unknownCount: number;
  requiredFailures: string[];
} {
  const passCount = checks.filter((c) => c.status === "pass").length;
  const failCount = checks.filter((c) => c.status === "fail").length;
  const unknownCount = checks.filter((c) => c.status === "unknown").length;
  const requiredFailures = checks
    .filter((c) => c.required && c.status === "fail")
    .map((c) => c.id);
  return { passCount, failCount, unknownCount, requiredFailures };
}
