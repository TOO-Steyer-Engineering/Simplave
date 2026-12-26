/**
 * P43v: Helpers for certification reasoning summaries, gate failure summarization, and readiness narratives.
 */

import type { GateOutcomeDto, CertificationRunSummaryDto } from "./document-operations-certification-types";

export function buildCertificationReasoningSummary(
  summary: CertificationRunSummaryDto
): string[] {
  const lines: string[] = [];
  lines.push(`Overall result: ${summary.resultStatus}`);
  if (summary.expired) {
    lines.push("Certification has expired");
  }
  const failed = summary.gateResults.filter((g) => g.result === "fail");
  const warned = summary.gateResults.filter((g) => g.result === "warn");
  if (failed.length > 0) {
    lines.push(`Blocking failures: ${failed.map((g) => g.gateCode).join(", ")}`);
  }
  if (warned.length > 0) {
    lines.push(`Warnings: ${warned.map((g) => g.gateCode).join(", ")}`);
  }
  if (summary.validUntil) {
    lines.push(`Valid until: ${summary.validUntil}`);
  }
  return lines;
}

export function summarizeGateFailures(gateResults: GateOutcomeDto[]): string[] {
  return gateResults
    .filter((g) => g.result === "fail" || g.result === "warn")
    .map((g) => `${g.gateCode} (${g.gateType}): ${g.rationale}`);
}

export function formatReadinessNarrative(gateResults: GateOutcomeDto[]): string[] {
  return gateResults.map((g) => {
    const icon = g.result === "pass" ? "✓" : g.result === "warn" ? "⚠" : g.result === "fail" ? "✗" : "—";
    return `${icon} ${g.gateCode}: ${g.rationale}`;
  });
}
