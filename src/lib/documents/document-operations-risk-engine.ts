/**
 * P43q: Pure helpers for risk scoring, register summarization, remediation aggregation, link grouping, and badges.
 */

import type {
  OperationRiskRecord,
  OperationExceptionRecord,
  OperationRemediationProgram,
  OperationRemediationProgramItem,
  RegisterLinkRecord,
  RiskSummaryDto,
  RiskBadge,
} from "./document-operations-risk-types";

export function computeOperationalRiskScore(
  severity: string,
  likelihood: string,
  _context?: Record<string, unknown>
): number {
  const sMap: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 };
  const lMap: Record<string, number> = { low: 1, medium: 2, high: 3 };
  return (sMap[severity] ?? 1) * (lMap[likelihood] ?? 1);
}

export function summarizeRiskRegister(risks: OperationRiskRecord[]): RiskSummaryDto {
  const bySeverity: Record<string, number> = {};
  let openCount = 0;
  for (const r of risks) {
    bySeverity[r.severity] = (bySeverity[r.severity] ?? 0) + 1;
    if (r.status === "open" || r.status === "in_mitigation") openCount++;
  }
  return { totalRisks: risks.length, openCount, bySeverity };
}

export function summarizeExceptionRegister(exceptions: OperationExceptionRecord[]): { total: number; approvedCount: number } {
  const approvedCount = exceptions.filter((e) => e.status === "approved").length;
  return { total: exceptions.length, approvedCount };
}

export function summarizeRemediationProgram(
  program: OperationRemediationProgram,
  items: OperationRemediationProgramItem[]
): { itemCount: number; doneCount: number; openCount: number; progressPercent: number } {
  const doneCount = items.filter((i) => i.itemStatus === "done").length;
  const openCount = items.filter((i) => i.itemStatus === "open" || i.itemStatus === "in_progress").length;
  const progressPercent = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;
  return { itemCount: items.length, doneCount, openCount, progressPercent };
}

export function groupRegisterLinksBySource(links: RegisterLinkRecord[]): Record<string, RegisterLinkRecord[]> {
  const bySource: Record<string, RegisterLinkRecord[]> = {};
  for (const l of links) {
    const key = l.riskId ? "risk" : l.exceptionId ? "exception" : "unknown";
    const arr = bySource[key] ?? [];
    arr.push(l);
    bySource[key] = arr;
  }
  return bySource;
}

export function computeRiskBadge(risk: OperationRiskRecord): RiskBadge {
  return risk.status;
}
