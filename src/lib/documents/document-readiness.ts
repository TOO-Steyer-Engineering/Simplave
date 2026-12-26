/**
 * P42f: Central document readiness engine.
 * Aggregates attachment, snapshot, signature, consequence and chain domain evaluations
 * into a unified readiness assessment for status transitions.
 */

import type {
  DocumentGuardIssue,
  DocumentDomainResult,
  DocumentReadinessDomain,
} from "./document-stage-guard-types";
import type { AttachmentViewModel } from "./attachment-types";
import { getAttachmentBlockingIssuesForTargetStatus } from "./attachment-readiness";
import { isSnapshotRequiredForDocumentStatus } from "@/lib/company/document-lifecycle";
import { getSignatureConfig } from "@/lib/company/document-signature";

export type DocumentReadinessContext = {
  documentType: string;
  currentStatus: string;
  targetStatus: string;
  attachments: AttachmentViewModel[];
  hasSnapshot: boolean;
  signatureStatus: "not_started" | "pending" | "signed" | "declined" | "expired" | null;
  relatedDocuments?: RelatedDocumentInfo[];
};

type RelatedDocumentInfo = {
  documentType: string;
  documentId: string;
  status: string;
  relationKind: "parent" | "child" | "sibling" | "predecessor" | "successor" | "reference";
};

function neutralDomain(domain: DocumentReadinessDomain): DocumentDomainResult {
  return { domain, ready: true, issues: [] };
}

export function evaluateAttachmentDomainReadiness(
  ctx: DocumentReadinessContext
): DocumentDomainResult {
  const attIssues = getAttachmentBlockingIssuesForTargetStatus(
    ctx.documentType, ctx.currentStatus, ctx.targetStatus, ctx.attachments
  );

  const issues: DocumentGuardIssue[] = attIssues.map((i) => ({
    code: i.code === "missing_required_attachment"
      ? "missing_required_attachment"
      : i.code === "duplicate_singleton_attachment"
        ? "duplicate_singleton_attachment"
        : "invalid_attachment_category_state",
    domain: "attachment" as const,
    severity: "error" as const,
    messageKey: i.messageKey,
    metadata: i.category ? { category: i.category } : null,
  }));

  return { domain: "attachment", ready: issues.length === 0, issues };
}

export function evaluateSnapshotDomainReadiness(
  ctx: DocumentReadinessContext
): DocumentDomainResult {
  const targetStage = ctx.targetStatus as Parameters<typeof isSnapshotRequiredForDocumentStatus>[0];
  const needsSnapshot = isSnapshotRequiredForDocumentStatus(targetStage);

  if (!needsSnapshot || ctx.hasSnapshot) {
    return neutralDomain("snapshot");
  }

  return {
    domain: "snapshot",
    ready: true,
    issues: [{
      code: "missing_required_snapshot",
      domain: "snapshot",
      severity: "warning",
      messageKey: "documentReadiness.missingSnapshot",
      metadata: null,
    }],
  };
}

export function evaluateSignatureDomainReadiness(
  ctx: DocumentReadinessContext
): DocumentDomainResult {
  const config = getSignatureConfig(ctx.documentType);

  if (config.requirement === "not_applicable") {
    return neutralDomain("signature");
  }

  if (config.requirement === "required" && ctx.signatureStatus !== "signed") {
    return {
      domain: "signature",
      ready: false,
      issues: [{
        code: "missing_required_signature",
        domain: "signature",
        severity: "error",
        messageKey: "documentReadiness.missingSignature",
        metadata: null,
      }],
    };
  }

  return neutralDomain("signature");
}

export function evaluateConsequenceDomainReadiness(
  _ctx: DocumentReadinessContext
): DocumentDomainResult {
  return neutralDomain("consequence");
}

export function evaluateChainDomainReadiness(
  ctx: DocumentReadinessContext
): DocumentDomainResult {
  if (!ctx.relatedDocuments || ctx.relatedDocuments.length === 0) {
    return neutralDomain("chain");
  }

  const { evaluateDocumentChainEnforcement } = require("./document-chain-enforcement");
  const chainEval = evaluateDocumentChainEnforcement({
    documentType: ctx.documentType,
    documentId: ctx.documentType,
    currentStatus: ctx.currentStatus,
    targetStatus: ctx.targetStatus,
    relatedDocuments: ctx.relatedDocuments,
  });

  if (chainEval.chainReady) return neutralDomain("chain");

  const issues: DocumentGuardIssue[] = chainEval.issues.map((i: any) => ({
    code: "invalid_document_chain_state" as const,
    domain: "chain" as const,
    severity: i.severity,
    messageKey: i.messageKey,
    metadata: i.metadata,
  }));

  return { domain: "chain", ready: false, issues };
}

export function evaluateDocumentReadiness(
  ctx: DocumentReadinessContext
): {
  ready: boolean;
  issues: DocumentGuardIssue[];
  domainResults: Record<DocumentReadinessDomain, DocumentDomainResult>;
} {
  const attachment = evaluateAttachmentDomainReadiness(ctx);
  const snapshot = evaluateSnapshotDomainReadiness(ctx);
  const signature = evaluateSignatureDomainReadiness(ctx);
  const consequence = evaluateConsequenceDomainReadiness(ctx);
  const chain = evaluateChainDomainReadiness(ctx);

  const domainResults: Record<DocumentReadinessDomain, DocumentDomainResult> = {
    attachment,
    snapshot,
    signature,
    consequence,
    chain,
    transition: neutralDomain("transition"),
  };

  const allIssues = [
    ...attachment.issues,
    ...snapshot.issues,
    ...signature.issues,
    ...consequence.issues,
    ...chain.issues,
  ];

  const hasBlockingError = allIssues.some((i) => i.severity === "error");

  return {
    ready: !hasBlockingError,
    issues: allIssues,
    domainResults,
  };
}
