import { describe, it, expect } from "vitest";
import {
  mapAuditTraceToTimelineEvents,
  mapComplianceMatrixToTimelineEvents,
  mapStageGuardEvaluationToDecisionHistory,
  mapAttachmentViewModelsToTimelineEvents,
  mapConsequenceSummaryToTimelineEvents,
  mapChainEvaluationToTimelineEvents,
} from "../document-timeline-adapters";
import type { DocumentAuditTrace, DocumentComplianceMatrix } from "../document-compliance-types";
import type { AttachmentViewModel } from "../attachment-types";
import type { DocumentConsequenceSummary, DocumentChainEvaluation } from "../document-chain-enforcement-types";

function makeAuditTrace(): DocumentAuditTrace {
  return {
    documentType: "receipt",
    documentId: "r-1",
    currentStatus: "draft",
    targetStatus: "finalized",
    entries: [
      {
        domain: "attachment",
        ruleCode: "attachment_required",
        decisionCode: "allowed",
        severity: "info",
        outcome: "pass",
        messageKey: "test.pass",
        sourceKind: "attachment_requirement",
        metadata: {},
        timestamp: "2025-01-01T10:00:00Z",
      },
      {
        domain: "stage_guard",
        ruleCode: "transition_legal",
        decisionCode: "blocked_transition",
        severity: "error",
        outcome: "fail",
        messageKey: "test.fail",
        sourceKind: "stage_transition_rule",
        metadata: { reason: "illegal" },
        timestamp: "2025-01-01T10:00:01Z",
      },
    ],
    finalDecision: "blocked_transition",
    evaluatedAt: "2025-01-01T10:00:01Z",
  };
}

describe("mapAuditTraceToTimelineEvents", () => {
  it("maps audit entries to timeline events", () => {
    const events = mapAuditTraceToTimelineEvents(makeAuditTrace());
    expect(events).toHaveLength(2);
    expect(events[0].source).toBe("audit_trace");
    expect(events[0].eventKind).toBe("audit_trace_entry");
    expect(events[1].severity).toBe("error");
    expect(events[1].outcome).toBe("fail");
  });

  it("preserves reason codes", () => {
    const events = mapAuditTraceToTimelineEvents(makeAuditTrace());
    expect(events[0].reasonCodes).toContain("allowed");
    expect(events[1].reasonCodes).toContain("blocked_transition");
  });
});

describe("mapComplianceMatrixToTimelineEvents", () => {
  it("maps compliance rules to events, skipping not_applicable", () => {
    const matrix: DocumentComplianceMatrix = {
      documentType: "receipt",
      currentStatus: "draft",
      targetStatus: null,
      entries: [
        {
          domain: "attachment",
          domainReady: true,
          rules: [
            { domain: "attachment", ruleCode: "attachment_required", status: "satisfied", severity: "info", sourceKind: "attachment_requirement", labelKey: "test", descriptionKey: "", details: null },
            { domain: "attachment", ruleCode: "attachment_singleton", status: "not_applicable", severity: "info", sourceKind: "attachment_policy", labelKey: "na", descriptionKey: "", details: null },
          ],
        },
      ],
      overallReady: true,
      violationCount: 0,
      warningCount: 0,
    };
    const events = mapComplianceMatrixToTimelineEvents(matrix);
    expect(events).toHaveLength(1);
    expect(events[0].source).toBe("compliance_matrix");
  });
});

describe("mapStageGuardEvaluationToDecisionHistory", () => {
  it("produces decision history entries", () => {
    const entries = mapStageGuardEvaluationToDecisionHistory(makeAuditTrace());
    expect(entries).toHaveLength(2);
    expect(entries[0].domain).toBe("attachment");
    expect(entries[1].outcome).toBe("fail");
  });
});

function makeAttachmentVm(overrides: Partial<AttachmentViewModel> = {}): AttachmentViewModel {
  return {
    id: "att-1",
    documentType: "receipt",
    documentId: "r-1",
    label: null,
    fileName: "doc.pdf",
    mimeType: "application/pdf",
    sizeBytes: 100,
    bucketName: null,
    objectPath: null,
    storageProvider: "supabase-storage",
    availabilityStatus: "available",
    previewUrl: null,
    downloadUrl: null,
    uploadedAt: "2025-01-01T09:00:00Z",
    uploadedBy: null,
    sourceKind: "document_attachment",
    category: "receipt_scan",
    categoryLabelKey: null,
    requirementCodes: [],
    isRequiredCandidate: false,
    requirementStatusSummary: null,
    ...overrides,
  };
}

describe("mapAttachmentViewModelsToTimelineEvents", () => {
  it("maps attachments to timeline events", () => {
    const attachments: AttachmentViewModel[] = [makeAttachmentVm()];
    const events = mapAttachmentViewModelsToTimelineEvents(attachments);
    expect(events).toHaveLength(1);
    expect(events[0].eventKind).toBe("attachment_added");
    expect(events[0].metadata.fileName).toBe("doc.pdf");
  });

  it("returns empty for no attachments", () => {
    expect(mapAttachmentViewModelsToTimelineEvents([])).toHaveLength(0);
  });
});

describe("mapConsequenceSummaryToTimelineEvents", () => {
  it("maps consequences to events", () => {
    const summary: DocumentConsequenceSummary = {
      documentType: "receipt",
      documentId: "r-1",
      triggerStatus: "void",
      consequences: [
        { id: "c1", kind: "recalculate_readiness", status: "executed", executionMode: "sync", targetKind: "chain", targetDocumentType: null, targetDocumentId: null, description: "test", labelKey: "test", metadata: null, executedAt: "2025-01-01T11:00:00Z", errorCode: null, errorMessageKey: null },
      ],
      totalPlanned: 1,
      totalExecuted: 1,
      totalFailed: 0,
      totalSkipped: 0,
      evaluatedAt: "2025-01-01T11:00:00Z",
    };
    const events = mapConsequenceSummaryToTimelineEvents(summary);
    expect(events).toHaveLength(1);
    expect(events[0].eventKind).toBe("consequence_executed");
    expect(events[0].outcome).toBe("executed");
  });
});

describe("mapChainEvaluationToTimelineEvents", () => {
  it("returns single pass event when no issues", () => {
    const evaluation: DocumentChainEvaluation = {
      documentType: "receipt",
      documentId: "r-1",
      currentStatus: "draft",
      targetStatus: "finalized",
      issues: [],
      chainReady: true,
    };
    const events = mapChainEvaluationToTimelineEvents(evaluation);
    expect(events).toHaveLength(1);
    expect(events[0].outcome).toBe("pass");
  });

  it("maps chain issues to blocked events", () => {
    const evaluation: DocumentChainEvaluation = {
      documentType: "payment_confirmation",
      documentId: "pc-1",
      currentStatus: "draft",
      targetStatus: "confirmed",
      issues: [
        { code: "chain_predecessor_void", ruleCode: "predecessor_must_not_be_void", severity: "error", relatedDocumentType: "invoice", relatedDocumentId: "inv-1", relationKind: "predecessor", messageKey: "test", metadata: null },
      ],
      chainReady: false,
    };
    const events = mapChainEvaluationToTimelineEvents(evaluation);
    expect(events).toHaveLength(1);
    expect(events[0].outcome).toBe("blocked");
    expect(events[0].severity).toBe("error");
  });
});
