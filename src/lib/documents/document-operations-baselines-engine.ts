/**
 * P43u: Pure helpers for baseline payload validation, compatibility summarization, divergence detection, import-state summarization, and badges.
 */

import type {
  OperationStandardsBaseline,
  OperationBaselineImport,
  CompatibilityFindingDto,
  DivergenceSummaryDto,
  BaselineImportStateDto,
  BaselineBadge,
} from "./document-operations-baselines-types";

const SUPPORTED_DOMAINS = [
  "playbook_authoring",
  "service_profile",
  "control_profile",
  "benchmark_profile",
  "change_package",
];

export function validateOperationalBaselinePayload(
  domain: string,
  payload: Record<string, unknown>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!SUPPORTED_DOMAINS.includes(domain)) {
    errors.push(`unsupported_domain: ${domain}`);
  }
  if (!payload || typeof payload !== "object") {
    errors.push("payload_required");
  }
  return { valid: errors.length === 0, errors };
}

export function summarizeBaselineCompatibility(
  baseline: OperationStandardsBaseline,
  targetDomain: string
): CompatibilityFindingDto {
  const findings: string[] = [];
  const warnings: string[] = [];
  if (!SUPPORTED_DOMAINS.includes(baseline.baselineDomain)) {
    findings.push("Baseline domain not supported");
  }
  if (baseline.baselineDomain !== targetDomain) {
    warnings.push(`Domain mismatch: ${baseline.baselineDomain} vs ${targetDomain}`);
  }
  if (baseline.status !== "published") {
    findings.push("Baseline must be published to import");
  }
  return {
    compatible: findings.length === 0,
    findings,
    warnings,
  };
}

export function detectBaselineDivergence(
  importRecord: OperationBaselineImport,
  _currentLocalState?: Record<string, unknown>
): DivergenceSummaryDto {
  if (importRecord.importStatus === "diverged") {
    return {
      hasDivergence: true,
      divergenceCount: 1,
      lastDivergenceAt: importRecord.updatedAt,
    };
  }
  return {
    hasDivergence: false,
    divergenceCount: 0,
    lastDivergenceAt: null,
  };
}

export function summarizeBaselineImportState(
  importRecord: OperationBaselineImport
): BaselineImportStateDto {
  const compat = (importRecord.compatibilitySummary as Record<string, unknown>) ?? {};
  const compatible = compat.compatible as boolean | undefined;
  const compatibilityLabel = compatible === true ? "compatible" : compatible === false ? "incompatible" : "unknown";
  return {
    importId: importRecord.id,
    status: importRecord.importStatus,
    sourceVersion: importRecord.sourceVersionLabel,
    localVersion: importRecord.localVersionLabel,
    compatibilityLabel,
  };
}

export function computeBaselineBadge(
  baseline?: OperationStandardsBaseline,
  importRecord?: OperationBaselineImport
): BaselineBadge {
  if (importRecord) {
    if (importRecord.importStatus === "incompatible") return "incompatible";
    if (importRecord.importStatus === "diverged") return "diverged";
    if (importRecord.importStatus === "imported") return "imported";
  }
  if (baseline) {
    if (baseline.status === "published") return "published";
    return "draft";
  }
  return "draft";
}
