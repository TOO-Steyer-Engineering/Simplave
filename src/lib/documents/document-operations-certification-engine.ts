/**
 * P43v: Pure helpers for gate evaluation, certification result computation, expiration handling, and badges.
 * Gate evaluation reuses existing controls, benchmarks, baselines, change-package states, remediation, and service posture.
 */

import type {
  OperationCertificationProfile,
  OperationReadinessGate,
  OperationCertificationRun,
  GateOutcomeDto,
  CertificationRunSummaryDto,
  CertificationBadge,
} from "./document-operations-certification-types";

export type GateEvaluationInputs = {
  controlFindingCount?: number;
  benchmarkScore?: number;
  baselineImportCount?: number;
  changePackageActiveCount?: number;
  changePackageScheduledCount?: number;
  remediationProgress?: number;
  serviceObligationMet?: number;
  serviceObligationTotal?: number;
};

export function evaluateOperationalReadinessGates(
  gates: OperationReadinessGate[],
  inputs: GateEvaluationInputs
): GateOutcomeDto[] {
  const outcomes: GateOutcomeDto[] = [];
  for (const gate of gates.sort((a, b) => a.gateOrder - b.gateOrder)) {
    const req = gate.requirementConfig as Record<string, unknown>;
    const type = gate.gateType;
    let result: "pass" | "warn" | "fail" | "skipped" = "pass";
    let rationale = "";

    if (type === "control_posture") {
      const maxFindings = (req.maxFindings as number) ?? 5;
      const count = inputs.controlFindingCount ?? 0;
      if (count > maxFindings) {
        result = gate.blocking ? "fail" : "warn";
        rationale = `Control findings (${count}) exceed threshold (${maxFindings})`;
      } else {
        rationale = `Control findings (${count}) within threshold`;
      }
    } else if (type === "benchmark_score") {
      const minScore = (req.minScore as number) ?? 60;
      const score = inputs.benchmarkScore ?? 0;
      if (score < minScore) {
        result = gate.blocking ? "fail" : "warn";
        rationale = `Benchmark score (${score}) below minimum (${minScore})`;
      } else {
        rationale = `Benchmark score (${score}) meets minimum`;
      }
    } else if (type === "baseline_adoption") {
      const minImports = (req.minImports as number) ?? 0;
      const count = inputs.baselineImportCount ?? 0;
      if (count < minImports) {
        result = gate.blocking ? "fail" : "warn";
        rationale = `Baseline imports (${count}) below minimum (${minImports})`;
      } else {
        rationale = `Baseline imports (${count}) meet minimum`;
      }
    } else if (type === "change_package_posture") {
      const maxScheduled = (req.maxScheduled as number) ?? 10;
      const scheduled = inputs.changePackageScheduledCount ?? 0;
      const active = inputs.changePackageActiveCount ?? 0;
      if (scheduled > maxScheduled && active === 0) {
        result = gate.blocking ? "fail" : "warn";
        rationale = `Too many scheduled changes (${scheduled}) without active`;
      } else {
        rationale = `Change package posture: ${active} active, ${scheduled} scheduled`;
      }
    } else if (type === "remediation_progress") {
      const minProgress = (req.minProgress as number) ?? 0;
      const progress = inputs.remediationProgress ?? 0;
      if (progress < minProgress) {
        result = gate.blocking ? "fail" : "warn";
        rationale = `Remediation progress (${progress}%) below minimum (${minProgress}%)`;
      } else {
        rationale = `Remediation progress (${progress}%) meets minimum`;
      }
    } else if (type === "service_discipline") {
      const total = inputs.serviceObligationTotal ?? 0;
      const met = inputs.serviceObligationMet ?? 0;
      const minPct = (req.minMetPercent as number) ?? 80;
      const pct = total > 0 ? (met / total) * 100 : 100;
      if (pct < minPct) {
        result = gate.blocking ? "fail" : "warn";
        rationale = `Service obligation met (${pct.toFixed(0)}%) below minimum (${minPct}%)`;
      } else {
        rationale = `Service obligation met (${pct.toFixed(0)}%)`;
      }
    } else {
      result = "skipped";
      rationale = `Gate type ${type} not evaluated`;
    }

    outcomes.push({ gateId: gate.id, gateCode: gate.gateCode, gateType: type, result, rationale });
  }
  return outcomes;
}

export function computeCertificationResult(
  gateOutcomes: GateOutcomeDto[]
): "pass" | "conditional_pass" | "fail" {
  const fails = gateOutcomes.filter((o) => o.result === "fail");
  const warns = gateOutcomes.filter((o) => o.result === "warn");
  if (fails.length > 0) return "fail";
  if (warns.length > 0) return "conditional_pass";
  return "pass";
}

export function summarizeCertificationRun(
  run: OperationCertificationRun,
  gateResults: GateOutcomeDto[]
): CertificationRunSummaryDto {
  const expired = isCertificationExpired(run);
  return {
    resultStatus: expired ? "expired" : run.resultStatus,
    gateResults,
    validUntil: run.validUntil,
    expired,
  };
}

export function isCertificationExpired(run: OperationCertificationRun): boolean {
  if (!run.validUntil) return false;
  return new Date(run.validUntil) < new Date();
}

export function computeCertificationBadge(
  run: OperationCertificationRun
): CertificationBadge {
  if (isCertificationExpired(run)) return "expired";
  return run.resultStatus as CertificationBadge;
}
