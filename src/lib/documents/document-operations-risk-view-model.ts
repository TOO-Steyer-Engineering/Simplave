/**
 * P43q: View models for register rows, remediation progress cards, linked-context summaries, and executive/control summaries.
 */

import type { OperationRiskRecord, OperationExceptionRecord, OperationRemediationProgram, OperationRemediationProgramItem } from "./document-operations-risk-types";
import { summarizeRemediationProgram } from "./document-operations-risk-engine";

export type RiskRegisterRowViewModel = {
  id: string;
  riskCode: string;
  title: string;
  severity: string;
  status: string;
};

export type ExceptionRegisterRowViewModel = {
  id: string;
  exceptionCode: string;
  title: string;
  status: string;
  expiresAt: string | null;
};

export type RemediationProgressCardViewModel = {
  programId: string;
  programCode: string;
  title: string;
  itemCount: number;
  doneCount: number;
  progressPercent: number;
};

export type LinkedContextSummaryViewModel = {
  linkType: string;
  riskCount: number;
  exceptionCount: number;
};

export function mapRiskToRegisterRow(risk: OperationRiskRecord): RiskRegisterRowViewModel {
  return {
    id: risk.id,
    riskCode: risk.riskCode,
    title: risk.title,
    severity: risk.severity,
    status: risk.status,
  };
}

export function mapExceptionToRegisterRow(exception: OperationExceptionRecord): ExceptionRegisterRowViewModel {
  return {
    id: exception.id,
    exceptionCode: exception.exceptionCode,
    title: exception.title,
    status: exception.status,
    expiresAt: exception.expiresAt,
  };
}

export function mapToRemediationProgressCard(
  program: OperationRemediationProgram,
  items: OperationRemediationProgramItem[]
): RemediationProgressCardViewModel {
  const summary = summarizeRemediationProgram(program, items);
  return {
    programId: program.id,
    programCode: program.programCode,
    title: program.title,
    itemCount: summary.itemCount,
    doneCount: summary.doneCount,
    progressPercent: summary.progressPercent,
  };
}
