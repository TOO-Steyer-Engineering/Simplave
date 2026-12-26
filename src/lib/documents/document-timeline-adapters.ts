/**
 * P42i: Event source adapters mapping existing domain data to unified timeline events.
 */

import type {
  DocumentTimelineEvent,
  DocumentTimelineEventKind,
  DocumentTimelineEventSource,
  DocumentTimelineSeverity,
  DocumentTimelineOutcome,
  DocumentDecisionHistoryEntry,
} from "./document-timeline-types";
import type {
  DocumentAuditTrace,
  DocumentComplianceMatrix,
} from "./document-compliance-types";
import type { AttachmentViewModel } from "./attachment-types";
import type {
  DocumentConsequenceSummary,
  DocumentChainEvaluation,
} from "./document-chain-enforcement-types";

let adapterIdCounter = 0;
function nextEventId(prefix: string): string {
  return `${prefix}_${++adapterIdCounter}`;
}

function mapSeverity(s: string): DocumentTimelineSeverity {
  if (s === "error") return "error";
  if (s === "warning") return "warning";
  if (s === "success") return "success";
  return "info";
}

function mapOutcome(o: string): DocumentTimelineOutcome {
  if (o === "pass") return "pass";
  if (o === "fail") return "fail";
  if (o === "skip") return "skip";
  if (o === "blocked") return "blocked";
  if (o === "executed") return "executed";
  return "pass";
}

export function mapAuditTraceToTimelineEvents(
  trace: DocumentAuditTrace
): DocumentTimelineEvent[] {
  return trace.entries.map((entry) => ({
    id: nextEventId("audit"),
    occurredAt: entry.timestamp,
    eventKind: "audit_trace_entry" as DocumentTimelineEventKind,
    source: "audit_trace" as DocumentTimelineEventSource,
    titleKey: entry.messageKey,
    descriptionKey: null,
    severity: mapSeverity(entry.severity),
    outcome: mapOutcome(entry.outcome),
    actorLabel: null,
    actorKind: "guard" as const,
    reasonCodes: [entry.decisionCode],
    metadata: entry.metadata ?? {},
    sortKey: `${entry.timestamp}_audit_${entry.ruleCode}`,
  }));
}

export function mapComplianceMatrixToTimelineEvents(
  matrix: DocumentComplianceMatrix
): DocumentTimelineEvent[] {
  const events: DocumentTimelineEvent[] = [];
  const now = new Date().toISOString();

  for (const entry of matrix.entries) {
    for (const rule of entry.rules) {
      if (rule.status === "not_applicable") continue;

      events.push({
        id: nextEventId("compliance"),
        occurredAt: now,
        eventKind: "compliance_check",
        source: "compliance_matrix",
        titleKey: rule.labelKey,
        descriptionKey: rule.descriptionKey || null,
        severity: rule.status === "violated" ? "error" : rule.status === "warning" ? "warning" : "success",
        outcome: rule.status === "violated" ? "fail" : "pass",
        actorLabel: null,
        actorKind: "policy",
        reasonCodes: [rule.ruleCode],
        metadata: rule.details ?? {},
        sortKey: `${now}_compliance_${rule.domain}_${rule.ruleCode}`,
      });
    }
  }

  return events;
}

export function mapStageGuardEvaluationToDecisionHistory(
  trace: DocumentAuditTrace
): DocumentDecisionHistoryEntry[] {
  return trace.entries.map((entry) => ({
    id: nextEventId("decision"),
    occurredAt: entry.timestamp,
    domain: entry.domain,
    ruleCode: entry.ruleCode,
    decisionCode: entry.decisionCode,
    outcome: mapOutcome(entry.outcome),
    titleKey: entry.messageKey,
    descriptionKey: null,
    reasonCodes: [entry.decisionCode],
    metadata: entry.metadata ?? {},
  }));
}

export function mapAttachmentViewModelsToTimelineEvents(
  attachments: AttachmentViewModel[]
): DocumentTimelineEvent[] {
  return attachments.map((att) => ({
    id: nextEventId("attach"),
    occurredAt: att.uploadedAt ?? new Date().toISOString(),
    eventKind: "attachment_added" as DocumentTimelineEventKind,
    source: "attachment_policy" as DocumentTimelineEventSource,
    titleKey: "documentTimeline.attachmentAdded",
    descriptionKey: null,
    severity: "info" as DocumentTimelineSeverity,
    outcome: null,
    actorLabel: null,
    actorKind: "user" as const,
    reasonCodes: [],
    metadata: {
      fileName: att.fileName,
      category: att.category ?? "",
      attachmentId: att.id,
    },
    sortKey: `${att.uploadedAt ?? "0000"}_attach_${att.id}`,
  }));
}

export function mapConsequenceSummaryToTimelineEvents(
  summary: DocumentConsequenceSummary
): DocumentTimelineEvent[] {
  return summary.consequences.map((c) => ({
    id: nextEventId("csq"),
    occurredAt: c.executedAt ?? summary.evaluatedAt,
    eventKind: c.status === "executed" ? "consequence_executed" as DocumentTimelineEventKind : "consequence_planned" as DocumentTimelineEventKind,
    source: "consequence_engine" as DocumentTimelineEventSource,
    titleKey: c.labelKey,
    descriptionKey: null,
    severity: c.status === "failed" ? "error" : c.status === "executed" ? "success" : "info",
    outcome: c.status === "executed" ? "executed" : c.status === "failed" ? "fail" : "skip",
    actorLabel: null,
    actorKind: "system" as const,
    reasonCodes: c.errorCode ? [c.errorCode] : [],
    metadata: c.metadata ?? {},
    sortKey: `${c.executedAt ?? summary.evaluatedAt}_csq_${c.kind}`,
  }));
}

export function mapChainEvaluationToTimelineEvents(
  evaluation: DocumentChainEvaluation
): DocumentTimelineEvent[] {
  if (evaluation.issues.length === 0) {
    return [{
      id: nextEventId("chain"),
      occurredAt: new Date().toISOString(),
      eventKind: "chain_evaluation",
      source: "chain_enforcement",
      titleKey: "documentTimeline.chainReady",
      descriptionKey: null,
      severity: "success",
      outcome: "pass",
      actorLabel: null,
      actorKind: "guard",
      reasonCodes: [],
      metadata: {},
      sortKey: `${new Date().toISOString()}_chain_ok`,
    }];
  }

  return evaluation.issues.map((issue) => ({
    id: nextEventId("chain"),
    occurredAt: new Date().toISOString(),
    eventKind: "chain_evaluation" as DocumentTimelineEventKind,
    source: "chain_enforcement" as DocumentTimelineEventSource,
    titleKey: issue.messageKey,
    descriptionKey: null,
    severity: mapSeverity(issue.severity),
    outcome: issue.severity === "error" ? "blocked" as DocumentTimelineOutcome : "pass" as DocumentTimelineOutcome,
    actorLabel: null,
    actorKind: "guard" as const,
    reasonCodes: [issue.code],
    metadata: issue.metadata ?? {},
    sortKey: `${new Date().toISOString()}_chain_${issue.code}`,
  }));
}
