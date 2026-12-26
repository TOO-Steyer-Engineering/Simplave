/**
 * P43v: View models for gate lists, certification cards, readiness banners, and admin/executive summaries.
 */

import type { GateOutcomeDto, CertificationRunSummaryDto } from "./document-operations-certification-types";
import { computeCertificationBadge } from "./document-operations-certification-engine";
import { buildCertificationReasoningSummary } from "./document-operations-certification-explain";
import type { OperationCertificationRun } from "./document-operations-certification-types";

export type GateListRowViewModel = {
  gateId: string;
  gateCode: string;
  gateType: string;
  result: string;
  rationale: string;
};

export type CertificationCardViewModel = {
  runId: string;
  resultStatus: string;
  badge: string;
  validUntil: string | null;
  expired: boolean;
  reasoningLines: string[];
};

export type ReadinessBannerViewModel = {
  resultStatus: string;
  badge: string;
  failedGateCount: number;
  warnedGateCount: number;
  message: string;
};

export type AdminCertificationSummaryViewModel = {
  lastRun: CertificationCardViewModel | null;
  passCount: number;
  failCount: number;
  expiredCount: number;
};

export function mapGateToRowViewModel(outcome: GateOutcomeDto): GateListRowViewModel {
  return {
    gateId: outcome.gateId,
    gateCode: outcome.gateCode,
    gateType: outcome.gateType,
    result: outcome.result,
    rationale: outcome.rationale,
  };
}

export function mapToCertificationCard(
  run: OperationCertificationRun,
  summary: CertificationRunSummaryDto
): CertificationCardViewModel {
  const badge = computeCertificationBadge(run);
  const reasoningLines = buildCertificationReasoningSummary(summary);
  return {
    runId: run.id,
    resultStatus: summary.resultStatus,
    badge,
    validUntil: summary.validUntil,
    expired: summary.expired,
    reasoningLines,
  };
}

export function mapToReadinessBanner(summary: CertificationRunSummaryDto): ReadinessBannerViewModel {
  const failed = summary.gateResults.filter((g) => g.result === "fail");
  const warned = summary.gateResults.filter((g) => g.result === "warn");
  const badge = summary.expired ? "expired" : summary.resultStatus;
  let message = summary.resultStatus;
  if (failed.length > 0) message += ` (${failed.length} blocking)`;
  if (warned.length > 0) message += ` (${warned.length} warnings)`;
  return {
    resultStatus: summary.resultStatus,
    badge,
    failedGateCount: failed.length,
    warnedGateCount: warned.length,
    message,
  };
}

export function mapToAdminCertificationSummary(
  runs: OperationCertificationRun[],
  lastRunCard: CertificationCardViewModel | null
): AdminCertificationSummaryViewModel {
  const passCount = runs.filter((r) => r.resultStatus === "pass").length;
  const failCount = runs.filter((r) => r.resultStatus === "fail").length;
  const expiredCount = runs.filter((r) => r.resultStatus === "expired").length;
  return {
    lastRun: lastRunCard,
    passCount,
    failCount,
    expiredCount,
  };
}
