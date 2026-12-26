/**
 * P42g: Audit trace for document stage guard decisions.
 * Transforms guard and compliance results into structured, traceable decision records.
 */

import type {
  DocumentAuditTrace,
  DocumentAuditTraceEntry,
  ComplianceDecisionCode,
  ComplianceDomain,
} from "./document-compliance-types";
import type { DocumentGuardEvaluation } from "./document-stage-guard-types";
import type { DocumentComplianceMatrix } from "./document-compliance-types";

export function buildDocumentAuditTrace(
  documentId: string,
  evaluation: DocumentGuardEvaluation
): DocumentAuditTrace {
  const now = new Date().toISOString();
  const entries: DocumentAuditTraceEntry[] = [];

  for (const [domainKey, domainResult] of Object.entries(evaluation.domainResults)) {
    const rawDomain = domainKey as string;
    const domain: ComplianceDomain = rawDomain === "transition" ? "stage_guard" : rawDomain as ComplianceDomain;

    if (domainResult.issues.length === 0) {
      entries.push({
        domain,
        ruleCode: "transition_legal",
        decisionCode: "allowed",
        severity: "info",
        outcome: "pass",
        messageKey: "documentAuditTrace.domainPassed",
        sourceKind: "stage_transition_rule",
        metadata: { domain: domainKey },
        timestamp: now,
      });
    } else {
      for (const issue of domainResult.issues) {
        const decisionCode = mapIssueToDec(issue.domain);
        entries.push({
          domain: issue.domain === "transition" ? "stage_guard" : issue.domain as ComplianceDomain,
          ruleCode: issue.code === "missing_required_attachment" ? "attachment_required"
            : issue.code === "missing_required_signature" ? "signature_required"
            : issue.code === "missing_required_snapshot" ? "snapshot_required"
            : issue.code === "immutable_status_transition" ? "transition_immutable"
            : "transition_legal",
          decisionCode,
          severity: issue.severity,
          outcome: issue.severity === "error" ? "fail" : "pass",
          messageKey: issue.messageKey,
          sourceKind: issue.domain === "attachment" ? "attachment_requirement"
            : issue.domain === "snapshot" ? "snapshot_rule"
            : issue.domain === "signature" ? "signature_config"
            : "stage_transition_rule",
          metadata: issue.metadata,
          timestamp: now,
        });
      }
    }
  }

  const hasFail = entries.some((e) => e.outcome === "fail");
  let finalDecision: ComplianceDecisionCode = "allowed";
  if (hasFail) {
    const failEntry = entries.find((e) => e.outcome === "fail");
    finalDecision = failEntry?.decisionCode ?? "blocked_transition";
  }

  return {
    documentType: evaluation.documentType,
    documentId,
    currentStatus: evaluation.currentStatus,
    targetStatus: evaluation.targetStatus,
    entries,
    finalDecision,
    evaluatedAt: now,
  };
}

export function buildDocumentActionDecisionTrace(
  documentId: string,
  evaluation: DocumentGuardEvaluation
): DocumentAuditTrace {
  return buildDocumentAuditTrace(documentId, evaluation);
}

export function extractComplianceReasonCodes(
  trace: DocumentAuditTrace
): ComplianceDecisionCode[] {
  const codes = new Set<ComplianceDecisionCode>();
  for (const entry of trace.entries) {
    if (entry.outcome === "fail") {
      codes.add(entry.decisionCode);
    }
  }
  if (codes.size === 0) codes.add("allowed");
  return Array.from(codes);
}

export function buildAuditTraceFromMatrix(
  documentId: string,
  matrix: DocumentComplianceMatrix
): DocumentAuditTrace {
  const now = new Date().toISOString();
  const entries: DocumentAuditTraceEntry[] = [];

  for (const entry of matrix.entries) {
    if (entry.rules.length === 0) {
      entries.push({
        domain: entry.domain,
        ruleCode: "transition_legal",
        decisionCode: "allowed",
        severity: "info",
        outcome: "pass",
        messageKey: "documentAuditTrace.domainPassed",
        sourceKind: "stage_transition_rule",
        metadata: { domain: entry.domain },
        timestamp: now,
      });
    } else {
      for (const rule of entry.rules) {
        entries.push({
          domain: rule.domain,
          ruleCode: rule.ruleCode,
          decisionCode: rule.status === "violated" ? mapDomainToDecision(rule.domain) : "allowed",
          severity: rule.severity,
          outcome: rule.status === "violated" ? "fail" : "pass",
          messageKey: rule.labelKey,
          sourceKind: rule.sourceKind,
          metadata: rule.details,
          timestamp: now,
        });
      }
    }
  }

  const hasFail = entries.some((e) => e.outcome === "fail");
  const failEntry = entries.find((e) => e.outcome === "fail");

  return {
    documentType: matrix.documentType,
    documentId,
    currentStatus: matrix.currentStatus,
    targetStatus: matrix.targetStatus ?? "",
    entries,
    finalDecision: hasFail ? (failEntry?.decisionCode ?? "blocked_transition") : "allowed",
    evaluatedAt: now,
  };
}

function mapIssueToDec(domain: string): ComplianceDecisionCode {
  return mapDomainToDecision(domain as ComplianceDomain);
}

function mapDomainToDecision(domain: ComplianceDomain | string): ComplianceDecisionCode {
  switch (domain) {
    case "attachment": return "blocked_attachment";
    case "signature": return "blocked_signature";
    case "snapshot": return "blocked_snapshot";
    case "consequence": return "blocked_consequence";
    case "chain": return "blocked_chain";
    case "transition":
    case "stage_guard": return "blocked_transition";
    default: return "blocked_transition";
  }
}
