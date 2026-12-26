/**
 * D33: Document Operations and Backfill
 * Read-only diagnostics and controlled repair utilities for admin/support.
 * No direct DB mutations – only assessment and idempotent backfill logic.
 */

import type { DocumentChainType, DocumentLifecycleStage } from "./document-lifecycle";
import { isSnapshotRequiredForDocumentStatus } from "./document-lifecycle";

export type DocumentHealthIssue = {
  key: string;
  severity: "error" | "warning" | "info";
  description: string;
};

export type DocumentHealthReport = {
  documentId: string;
  documentType: DocumentChainType;
  status: DocumentLifecycleStage;
  issues: DocumentHealthIssue[];
  isHealthy: boolean;
};

export type DocumentHealthInput = {
  documentId: string;
  documentType: DocumentChainType;
  status: string;
  revisionNumber: number | null;
  isCurrentRevision: boolean | null;
  parentDocumentId: string | null;
  companySnapshotPresent: boolean;
  legalEntityId: string | null;
  templateResolved: boolean;
  sentAt: string | null;
};

export function diagnoseDocumentHealth(input: DocumentHealthInput): DocumentHealthReport {
  const issues: DocumentHealthIssue[] = [];
  const stage = input.status as DocumentLifecycleStage;

  if (input.revisionNumber === null || input.revisionNumber === 0) {
    issues.push({
      key: "legacy_revision_number",
      severity: "warning",
      description: "revision_number is null or 0 – likely a legacy document from before D20 migration.",
    });
  }

  if (input.isCurrentRevision === null) {
    issues.push({
      key: "missing_is_current_revision",
      severity: "warning",
      description: "is_current_revision is null – legacy document needs backfill.",
    });
  }

  if (input.isCurrentRevision === false && !input.parentDocumentId) {
    issues.push({
      key: "orphaned_revision",
      severity: "error",
      description: "is_current_revision is false but no parent_document_id set – orphaned revision.",
    });
  }

  if (isSnapshotRequiredForDocumentStatus(stage) && !input.companySnapshotPresent) {
    issues.push({
      key: "missing_snapshot_for_final_status",
      severity: "error",
      description: `Status "${input.status}" requires a snapshot, but none is present.`,
    });
  }

  if (!input.legalEntityId) {
    issues.push({
      key: "no_legal_entity",
      severity: "info",
      description: "No legal_entity_id assigned.",
    });
  }

  if (!input.templateResolved) {
    issues.push({
      key: "no_template",
      severity: "warning",
      description: "No template could be resolved for this document.",
    });
  }

  if (["sent", "paid", "finalized", "accepted"].includes(input.status) && !input.sentAt) {
    issues.push({
      key: "no_sent_at_for_sent_status",
      severity: "warning",
      description: `Status "${input.status}" but sent_at is null.`,
    });
  }

  return {
    documentId: input.documentId,
    documentType: input.documentType,
    status: stage,
    issues,
    isHealthy: issues.filter((i) => i.severity === "error").length === 0,
  };
}

export type BackfillRevisionInput = {
  documentId: string;
  currentRevisionNumber: number | null;
  currentIsCurrentRevision: boolean | null;
};

export type BackfillRevisionResult = {
  documentId: string;
  needsBackfill: boolean;
  updates: {
    revisionNumber?: number;
    isCurrentRevision?: boolean;
  };
};

export function computeRevisionBackfill(input: BackfillRevisionInput): BackfillRevisionResult {
  const updates: BackfillRevisionResult["updates"] = {};
  let needsBackfill = false;

  if (input.currentRevisionNumber === null || input.currentRevisionNumber === 0) {
    updates.revisionNumber = 1;
    needsBackfill = true;
  }

  if (input.currentIsCurrentRevision === null) {
    updates.isCurrentRevision = true;
    needsBackfill = true;
  }

  return {
    documentId: input.documentId,
    needsBackfill,
    updates,
  };
}

export type BatchDiagnosisResult = {
  total: number;
  healthy: number;
  withErrors: number;
  withWarnings: number;
  needsBackfill: number;
};

export function aggregateDiagnostics(
  reports: DocumentHealthReport[],
  backfills: BackfillRevisionResult[]
): BatchDiagnosisResult {
  return {
    total: reports.length,
    healthy: reports.filter((r) => r.isHealthy).length,
    withErrors: reports.filter((r) => r.issues.some((i) => i.severity === "error")).length,
    withWarnings: reports.filter((r) => r.issues.some((i) => i.severity === "warning")).length,
    needsBackfill: backfills.filter((b) => b.needsBackfill).length,
  };
}
