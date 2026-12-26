/**
 * P42h: Cross-document chain enforcement evaluator.
 * Evaluates inter-document dependencies and forbidden target constellations.
 */

import type {
  DocumentChainIssue,
  DocumentChainEvaluation,
  ChainRelationKind,
} from "./document-chain-enforcement-types";

export type ChainEnforcementContext = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  targetStatus: string;
  relatedDocuments: RelatedDocumentInfo[];
};

export type RelatedDocumentInfo = {
  documentType: string;
  documentId: string;
  status: string;
  relationKind: ChainRelationKind;
};

const TERMINAL_STATUSES = new Set(["void", "cancelled"]);
const FINALIZED_STATUSES = new Set(["finalized", "confirmed", "approved", "paid", "sent", "completed"]);

const CHAIN_RULES: {
  documentTypes: string[];
  rule: (ctx: ChainEnforcementContext) => DocumentChainIssue[];
}[] = [
  {
    documentTypes: ["payment_confirmation"],
    rule: (ctx) => {
      const issues: DocumentChainIssue[] = [];
      const invoiceRels = ctx.relatedDocuments.filter(
        (r) => r.documentType === "invoice" && r.relationKind === "predecessor"
      );
      for (const inv of invoiceRels) {
        if (TERMINAL_STATUSES.has(inv.status)) {
          issues.push({
            code: "chain_predecessor_void",
            ruleCode: "predecessor_must_not_be_void",
            severity: "error",
            relatedDocumentType: inv.documentType,
            relatedDocumentId: inv.documentId,
            relationKind: inv.relationKind,
            messageKey: "documentChainEnforcement.predecessorVoid",
            metadata: { relatedStatus: inv.status },
          });
        }
      }
      return issues;
    },
  },
  {
    documentTypes: ["receipt", "expense_receipt"],
    rule: (ctx) => {
      const issues: DocumentChainIssue[] = [];
      const predecessors = ctx.relatedDocuments.filter(
        (r) => r.relationKind === "predecessor"
      );
      for (const pred of predecessors) {
        if (TERMINAL_STATUSES.has(pred.status) && ctx.targetStatus !== "void") {
          issues.push({
            code: "chain_predecessor_void",
            ruleCode: "predecessor_must_not_be_void",
            severity: "error",
            relatedDocumentType: pred.documentType,
            relatedDocumentId: pred.documentId,
            relationKind: pred.relationKind,
            messageKey: "documentChainEnforcement.predecessorVoid",
            metadata: { relatedStatus: pred.status },
          });
        }
      }
      return issues;
    },
  },
  {
    documentTypes: ["dunning"],
    rule: (ctx) => {
      const issues: DocumentChainIssue[] = [];
      const invoiceRels = ctx.relatedDocuments.filter(
        (r) => r.documentType === "invoice" && r.relationKind === "predecessor"
      );
      for (const inv of invoiceRels) {
        if (inv.status === "paid" && ctx.targetStatus === "sent") {
          issues.push({
            code: "chain_sibling_conflict",
            ruleCode: "sibling_conflict",
            severity: "error",
            relatedDocumentType: inv.documentType,
            relatedDocumentId: inv.documentId,
            relationKind: inv.relationKind,
            messageKey: "documentChainEnforcement.siblingConflict",
            metadata: { relatedStatus: inv.status, reason: "invoice_already_paid" },
          });
        }
      }
      return issues;
    },
  },
];

export function evaluateDocumentChainEnforcement(
  ctx: ChainEnforcementContext
): DocumentChainEvaluation {
  const issues: DocumentChainIssue[] = [];

  for (const rule of CHAIN_RULES) {
    if (rule.documentTypes.includes(ctx.documentType) || rule.documentTypes.includes("*")) {
      issues.push(...rule.rule(ctx));
    }
  }

  return {
    documentType: ctx.documentType,
    documentId: ctx.documentId,
    currentStatus: ctx.currentStatus,
    targetStatus: ctx.targetStatus,
    issues,
    chainReady: !issues.some((i) => i.severity === "error"),
  };
}

export function getChainBlockingIssuesForTargetStatus(
  ctx: ChainEnforcementContext
): DocumentChainIssue[] {
  const evaluation = evaluateDocumentChainEnforcement(ctx);
  return evaluation.issues.filter((i) => i.severity === "error");
}

export function getRelatedDocumentContextSummary(
  relatedDocuments: RelatedDocumentInfo[]
): { total: number; byRelation: Record<string, number>; hasVoid: boolean; allFinalized: boolean } {
  const byRelation: Record<string, number> = {};
  let hasVoid = false;
  let allFinalized = true;

  for (const doc of relatedDocuments) {
    byRelation[doc.relationKind] = (byRelation[doc.relationKind] ?? 0) + 1;
    if (TERMINAL_STATUSES.has(doc.status)) hasVoid = true;
    if (!FINALIZED_STATUSES.has(doc.status)) allFinalized = false;
  }

  return {
    total: relatedDocuments.length,
    byRelation,
    hasVoid,
    allFinalized: relatedDocuments.length > 0 && allFinalized,
  };
}
