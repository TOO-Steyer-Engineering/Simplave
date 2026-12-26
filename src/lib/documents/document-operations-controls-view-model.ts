/**
 * P43o: View models for findings panels, surveillance summary cards, executive slices, and rules-console/control summaries.
 */

import type { OperationControlFinding, SurveillanceSummaryDto } from "./document-operations-controls-types";

export type FindingRowViewModel = {
  id: string;
  findingType: string;
  findingStatus: string;
  severity: string;
  remediationHint: string | null;
};

export type SurveillanceCardViewModel = {
  runId: string;
  profileId: string;
  issueCount: number;
  status: string;
  executedAt: string;
};

export function mapFindingToRow(finding: OperationControlFinding): FindingRowViewModel {
  const hint = finding.remediationHint as Record<string, unknown>;
  const hintText = typeof hint?.message === "string" ? hint.message : null;
  return {
    id: finding.id,
    findingType: finding.findingType,
    findingStatus: finding.findingStatus,
    severity: finding.severity,
    remediationHint: hintText,
  };
}

export function mapToSurveillanceCard(summary: SurveillanceSummaryDto): SurveillanceCardViewModel {
  return {
    runId: summary.runId,
    profileId: summary.profileId,
    issueCount: summary.issueCount,
    status: summary.status,
    executedAt: summary.executedAt,
  };
}
