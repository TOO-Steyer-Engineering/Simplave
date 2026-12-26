/**
 * P42l: Exception classification and operational hinting.
 */

import type {
  DocumentWorkItem,
  DocumentExceptionSummary,
  DocumentExceptionCategory,
} from "./document-work-queue-types";

export function classifyDocumentException(workItem: DocumentWorkItem): DocumentExceptionCategory {
  if (workItem.exceptionCategory !== "none") return workItem.exceptionCategory;
  switch (workItem.kind) {
    case "readiness_blocker": return "blocking";
    case "compliance_issue": return "policy_violation";
    case "chain_conflict": return "chain_conflict";
    case "consequence_failure": return "consequence_failure";
    case "escalation": return "escalation_required";
    case "followup": return "followup_open";
    case "attachment_missing": return "missing_required_data";
    default: return "none";
  }
}

export function buildDocumentExceptionSummary(workItems: DocumentWorkItem[]): DocumentExceptionSummary {
  const exceptions = workItems.filter((i) => classifyDocumentException(i) !== "none");
  const byCategory: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};

  for (const item of exceptions) {
    const cat = classifyDocumentException(item);
    byCategory[cat] = (byCategory[cat] ?? 0) + 1;
    bySeverity[item.severity] = (bySeverity[item.severity] ?? 0) + 1;
  }

  return {
    totalExceptions: exceptions.length,
    byCategory,
    bySeverity,
    topReasonCodes: [...new Set(exceptions.flatMap((i) => i.reasons.map((r) => r.code)))].slice(0, 10),
  };
}

export function summarizeOpenExceptions(workItems: DocumentWorkItem[]): { total: number; critical: number; high: number } {
  const open = workItems.filter((i) => i.status === "open" && classifyDocumentException(i) !== "none");
  return {
    total: open.length,
    critical: open.filter((i) => i.severity === "critical").length,
    high: open.filter((i) => i.severity === "high").length,
  };
}

export function getRecommendedResolutionHints(workItem: DocumentWorkItem): string[] {
  const hints: string[] = [];
  switch (workItem.exceptionCategory) {
    case "blocking": hints.push("documentExceptions.hint.resolve_guard_blocks"); break;
    case "policy_violation": hints.push("documentExceptions.hint.fix_compliance"); break;
    case "chain_conflict": hints.push("documentExceptions.hint.resolve_chain"); break;
    case "consequence_failure": hints.push("documentExceptions.hint.investigate_consequence"); break;
    case "missing_required_data": hints.push("documentExceptions.hint.upload_attachment"); break;
    case "followup_open": hints.push("documentExceptions.hint.complete_followup"); break;
    case "escalation_required": hints.push("documentExceptions.hint.handle_escalation"); break;
    case "overdue": hints.push("documentExceptions.hint.address_overdue"); break;
    default: break;
  }
  return hints;
}
