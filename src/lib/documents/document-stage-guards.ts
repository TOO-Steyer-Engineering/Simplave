/**
 * P42f: Central stage guard for document status transitions.
 * Single entry point to check whether a status transition is legal and ready.
 */

import type {
  DocumentGuardDecision,
  DocumentGuardEvaluation,
  DocumentGuardIssue,
  DocumentTargetStatus,
  DocumentReadinessDomain,
  DocumentDomainResult,
} from "./document-stage-guard-types";
import type { DocumentReadinessContext } from "./document-readiness";
import { evaluateDocumentReadiness } from "./document-readiness";

const STATUS_TRANSITIONS: Record<string, Record<string, string[]>> = {
  payment_confirmation: {
    draft: ["confirmed", "void"],
    confirmed: [],
    void: [],
  },
  receipt: {
    draft: ["finalized", "void"],
    finalized: [],
    void: [],
  },
  expense_receipt: {
    draft: ["submitted", "void"],
    submitted: ["approved", "void"],
    approved: [],
    void: [],
  },
  dunning: {
    draft: ["sent", "void"],
    sent: ["paid", "void"],
    paid: [],
    void: [],
  },
  delivery_note: {
    draft: ["finalized", "void"],
    finalized: [],
    void: [],
  },
  proforma_invoice: {
    draft: ["finalized", "void"],
    finalized: [],
    void: [],
  },
};

const TARGET_STATUS_LABELS: Record<string, string> = {
  confirmed: "documentStageGuards.targetStatus.confirmed",
  finalized: "documentStageGuards.targetStatus.finalized",
  submitted: "documentStageGuards.targetStatus.submitted",
  approved: "documentStageGuards.targetStatus.approved",
  sent: "documentStageGuards.targetStatus.sent",
  paid: "documentStageGuards.targetStatus.paid",
  void: "documentStageGuards.targetStatus.void",
};

function neutralDomain(domain: DocumentReadinessDomain): DocumentDomainResult {
  return { domain, ready: true, issues: [] };
}

export function getLegalTargetStatuses(
  documentType: string,
  currentStatus: string
): string[] {
  return STATUS_TRANSITIONS[documentType]?.[currentStatus] ?? [];
}

export function getAllowedTargetStatuses(
  documentType: string,
  currentStatus: string,
  readinessCtx?: DocumentReadinessContext
): DocumentTargetStatus[] {
  const legal = getLegalTargetStatuses(documentType, currentStatus);

  return legal.map((target) => {
    if (!readinessCtx) {
      return {
        status: target,
        labelKey: TARGET_STATUS_LABELS[target] ?? target,
        allowed: true,
        blockingIssueCount: 0,
      };
    }

    const ctxForTarget = { ...readinessCtx, targetStatus: target };
    const readiness = evaluateDocumentReadiness(ctxForTarget);
    const blockingCount = readiness.issues.filter((i) => i.severity === "error").length;

    return {
      status: target,
      labelKey: TARGET_STATUS_LABELS[target] ?? target,
      allowed: readiness.ready,
      blockingIssueCount: blockingCount,
    };
  });
}

export function evaluateDocumentStageGuard(
  ctx: DocumentReadinessContext
): DocumentGuardEvaluation {
  const legal = getLegalTargetStatuses(ctx.documentType, ctx.currentStatus);

  if (!legal.includes(ctx.targetStatus)) {
    const issue: DocumentGuardIssue = {
      code: legal.length === 0 ? "immutable_status_transition" : "illegal_status_transition",
      domain: "transition",
      severity: "error",
      messageKey: legal.length === 0
        ? "documentStageGuards.immutableTransition"
        : "documentStageGuards.illegalTransition",
      metadata: {
        currentStatus: ctx.currentStatus,
        targetStatus: ctx.targetStatus,
      },
    };

    const neutralDomains: Record<DocumentReadinessDomain, DocumentDomainResult> = {
      attachment: neutralDomain("attachment"),
      snapshot: neutralDomain("snapshot"),
      signature: neutralDomain("signature"),
      consequence: neutralDomain("consequence"),
      chain: neutralDomain("chain"),
      transition: { domain: "transition", ready: false, issues: [issue] },
    };

    return {
      documentType: ctx.documentType,
      currentStatus: ctx.currentStatus,
      targetStatus: ctx.targetStatus,
      decision: { allowed: false, issues: [issue] },
      domainResults: neutralDomains,
    };
  }

  const readiness = evaluateDocumentReadiness(ctx);

  return {
    documentType: ctx.documentType,
    currentStatus: ctx.currentStatus,
    targetStatus: ctx.targetStatus,
    decision: {
      allowed: readiness.ready,
      issues: readiness.issues,
    },
    domainResults: readiness.domainResults,
  };
}

export function assertDocumentStageTransitionAllowed(
  ctx: DocumentReadinessContext
): DocumentGuardDecision {
  const evaluation = evaluateDocumentStageGuard(ctx);
  return evaluation.decision;
}
