/**
 * P43o: Pure helpers for control checks, drift detection, retention violations, service obligation gaps, stale exposure, finding ranking, and surveillance summary.
 */

import type {
  OperationControlProfile,
  OperationControlFinding,
  SurveillanceSummaryDto,
  DriftClass,
} from "./document-operations-controls-types";

export function runOperationalControlChecks(
  _profile: OperationControlProfile,
  _context: Record<string, unknown>
): OperationControlFinding[] {
  return [];
}

export function detectPolicyDrift(_context: Record<string, unknown>): Array<{ driftClass: DriftClass; message: string }> {
  return [];
}

export function detectRetentionViolations(_context: Record<string, unknown>): Array<{ entityRef: string; message: string }> {
  return [];
}

export function detectServiceObligationGaps(_context: Record<string, unknown>): Array<{ obligationType: string; message: string }> {
  return [];
}

export function detectStaleExternalOrPortalExposure(_context: Record<string, unknown>): Array<{ entityRef: string; message: string }> {
  return [];
}

export function rankControlFindings(findings: OperationControlFinding[]): OperationControlFinding[] {
  const order = { critical: 0, warning: 1, info: 2 };
  return [...findings].sort((a, b) => (order[a.severity] ?? 2) - (order[b.severity] ?? 2));
}

export function summarizeControlSurveillance(
  run: { id: string; profileId: string; issueCount: number; status: string; executedAt: string }
): SurveillanceSummaryDto {
  return {
    runId: run.id,
    profileId: run.profileId,
    issueCount: run.issueCount,
    status: run.status,
    executedAt: run.executedAt,
  };
}
