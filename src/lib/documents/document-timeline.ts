/**
 * P42i: Central timeline aggregator, provenance builder and decision history.
 * Orchestrates adapters into a unified, sorted, filterable timeline.
 */

import type {
  DocumentTimelineEvent,
  DocumentTimelineGroup,
  DocumentTimelineSummary,
  DocumentDecisionHistoryEntry,
  DocumentProvenanceFact,
  DocumentProvenanceSummary,
  DocumentTimelineBuildContext,
} from "./document-timeline-types";
import type { DocumentAuditTrace, DocumentComplianceMatrix } from "./document-compliance-types";
import type { AttachmentViewModel } from "./attachment-types";
import type { DocumentConsequenceSummary, DocumentChainEvaluation } from "./document-chain-enforcement-types";
import {
  mapAuditTraceToTimelineEvents,
  mapComplianceMatrixToTimelineEvents,
  mapStageGuardEvaluationToDecisionHistory,
  mapAttachmentViewModelsToTimelineEvents,
  mapConsequenceSummaryToTimelineEvents,
  mapChainEvaluationToTimelineEvents,
} from "./document-timeline-adapters";

export type DocumentTimelineInput = {
  context: DocumentTimelineBuildContext;
  auditTrace: DocumentAuditTrace | null;
  complianceMatrix: DocumentComplianceMatrix | null;
  attachments: AttachmentViewModel[];
  consequenceSummary: DocumentConsequenceSummary | null;
  chainEvaluation: DocumentChainEvaluation | null;
};

export function buildDocumentTimeline(
  input: DocumentTimelineInput
): DocumentTimelineEvent[] {
  const events: DocumentTimelineEvent[] = [];

  if (input.auditTrace) {
    events.push(...mapAuditTraceToTimelineEvents(input.auditTrace));
  }
  if (input.complianceMatrix) {
    events.push(...mapComplianceMatrixToTimelineEvents(input.complianceMatrix));
  }
  if (input.attachments.length > 0) {
    events.push(...mapAttachmentViewModelsToTimelineEvents(input.attachments));
  }
  if (input.consequenceSummary) {
    events.push(...mapConsequenceSummaryToTimelineEvents(input.consequenceSummary));
  }
  if (input.chainEvaluation) {
    events.push(...mapChainEvaluationToTimelineEvents(input.chainEvaluation));
  }

  events.sort((a, b) => b.sortKey.localeCompare(a.sortKey));

  return events;
}

export function buildDocumentDecisionHistory(
  input: DocumentTimelineInput
): DocumentDecisionHistoryEntry[] {
  const entries: DocumentDecisionHistoryEntry[] = [];

  if (input.auditTrace) {
    entries.push(...mapStageGuardEvaluationToDecisionHistory(input.auditTrace));
  }

  entries.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  return entries;
}

export function buildDocumentProvenanceSummary(
  input: DocumentTimelineInput
): DocumentProvenanceSummary {
  const facts: DocumentProvenanceFact[] = [];

  facts.push({
    key: "documentType",
    labelKey: "documentProvenance.documentType",
    value: input.context.documentType,
    source: "system",
  });

  facts.push({
    key: "currentStatus",
    labelKey: "documentProvenance.currentStatus",
    value: input.context.currentStatus,
    source: "system",
  });

  facts.push({
    key: "attachmentCount",
    labelKey: "documentProvenance.attachmentCount",
    value: String(input.context.attachmentCount),
    source: "attachment_policy",
  });

  facts.push({
    key: "snapshotPresent",
    labelKey: "documentProvenance.snapshotPresent",
    value: input.context.hasSnapshot ? "true" : "false",
    source: "system",
  });

  if (input.context.signatureStatus) {
    facts.push({
      key: "signatureStatus",
      labelKey: "documentProvenance.signatureStatus",
      value: input.context.signatureStatus,
      source: "system",
    });
  }

  if (input.context.legalEntityName) {
    facts.push({
      key: "legalEntity",
      labelKey: "documentProvenance.legalEntity",
      value: input.context.legalEntityName,
      source: "system",
    });
  }

  if (input.context.chainRelationCount > 0) {
    facts.push({
      key: "chainRelations",
      labelKey: "documentProvenance.chainRelations",
      value: String(input.context.chainRelationCount),
      source: "chain_enforcement",
    });
  }

  if (input.complianceMatrix) {
    facts.push({
      key: "complianceStatus",
      labelKey: "documentProvenance.complianceStatus",
      value: input.complianceMatrix.overallReady ? "ready" : "not_ready",
      source: "compliance_matrix",
    });
  }

  if (input.auditTrace) {
    facts.push({
      key: "lastDecision",
      labelKey: "documentProvenance.lastDecision",
      value: input.auditTrace.finalDecision,
      source: "audit_trace",
    });
  }

  return {
    documentType: input.context.documentType,
    documentId: input.context.documentId,
    facts,
    lastEvaluatedAt: input.auditTrace?.evaluatedAt ?? null,
  };
}

export function summarizeDocumentTimeline(
  events: DocumentTimelineEvent[]
): DocumentTimelineSummary {
  const bySource: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  const byEventKind: Record<string, number> = {};

  for (const e of events) {
    bySource[e.source] = (bySource[e.source] ?? 0) + 1;
    bySeverity[e.severity] = (bySeverity[e.severity] ?? 0) + 1;
    byEventKind[e.eventKind] = (byEventKind[e.eventKind] ?? 0) + 1;
  }

  return { totalEvents: events.length, bySource, bySeverity, byEventKind };
}

export function groupTimelineBySource(
  events: DocumentTimelineEvent[]
): DocumentTimelineGroup[] {
  const map = new Map<string, DocumentTimelineEvent[]>();

  for (const e of events) {
    if (!map.has(e.source)) map.set(e.source, []);
    map.get(e.source)!.push(e);
  }

  return Array.from(map.entries()).map(([source, evts]) => ({
    label: source,
    labelKey: `timelineSources.${source}`,
    events: evts,
  }));
}
