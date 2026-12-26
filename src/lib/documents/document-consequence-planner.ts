/**
 * P42h: Consequence planner for status-driven side effects.
 * Produces an idempotent, deterministic list of planned consequences.
 */

import type {
  PlannedDocumentConsequence,
  ConsequenceKind,
} from "./document-chain-enforcement-types";
import type { RelatedDocumentInfo } from "./document-chain-enforcement";

export type ConsequencePlanContext = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  targetStatus: string;
  relatedDocuments: RelatedDocumentInfo[];
};

let idCounter = 0;
function nextId(): string {
  return `csq_${Date.now()}_${++idCounter}`;
}

const CONSEQUENCE_RULES: {
  documentTypes: string[];
  trigger: (ctx: ConsequencePlanContext) => PlannedDocumentConsequence[];
}[] = [
  {
    documentTypes: ["payment_confirmation"],
    trigger: (ctx) => {
      if (ctx.targetStatus !== "confirmed") return [];
      const invoices = ctx.relatedDocuments.filter(
        (r) => r.documentType === "invoice" && r.relationKind === "predecessor"
      );
      return invoices.map((inv) => ({
        id: nextId(),
        kind: "update_related_status" as ConsequenceKind,
        status: "planned" as const,
        executionMode: "sync" as const,
        targetKind: "document" as const,
        targetDocumentType: inv.documentType,
        targetDocumentId: inv.documentId,
        description: `Mark invoice ${inv.documentId} as paid`,
        labelKey: "documentConsequences.markInvoicePaid",
        metadata: { targetStatus: "paid" },
      }));
    },
  },
  {
    documentTypes: ["expense_receipt", "receipt", "payment_confirmation", "dunning", "delivery_note", "proforma_invoice"],
    trigger: (ctx) => {
      if (ctx.targetStatus !== "void") return [];
      return [{
        id: nextId(),
        kind: "recalculate_readiness" as ConsequenceKind,
        status: "planned" as const,
        executionMode: "sync" as const,
        targetKind: "chain" as const,
        targetDocumentType: null,
        targetDocumentId: null,
        description: "Recalculate chain readiness after void",
        labelKey: "documentConsequences.recalculateReadiness",
        metadata: null,
      }];
    },
  },
  {
    documentTypes: ["dunning"],
    trigger: (ctx) => {
      if (ctx.targetStatus !== "sent") return [];
      const invoices = ctx.relatedDocuments.filter(
        (r) => r.documentType === "invoice" && r.relationKind === "predecessor"
      );
      return invoices.map((inv) => ({
        id: nextId(),
        kind: "set_flag" as ConsequenceKind,
        status: "planned" as const,
        executionMode: "sync" as const,
        targetKind: "document" as const,
        targetDocumentType: inv.documentType,
        targetDocumentId: inv.documentId,
        description: `Flag invoice ${inv.documentId} as overdue`,
        labelKey: "documentConsequences.flagInvoiceOverdue",
        metadata: { flag: "overdue" },
      }));
    },
  },
];

export function planDocumentConsequences(
  ctx: ConsequencePlanContext
): PlannedDocumentConsequence[] {
  const consequences: PlannedDocumentConsequence[] = [];

  for (const rule of CONSEQUENCE_RULES) {
    if (rule.documentTypes.includes(ctx.documentType)) {
      consequences.push(...rule.trigger(ctx));
    }
  }

  return dedupePlannedConsequences(consequences);
}

export function summarizePlannedConsequences(
  consequences: PlannedDocumentConsequence[]
): { total: number; byKind: Record<string, number> } {
  const byKind: Record<string, number> = {};
  for (const c of consequences) {
    byKind[c.kind] = (byKind[c.kind] ?? 0) + 1;
  }
  return { total: consequences.length, byKind };
}

export function dedupePlannedConsequences(
  consequences: PlannedDocumentConsequence[]
): PlannedDocumentConsequence[] {
  const seen = new Set<string>();
  return consequences.filter((c) => {
    const key = `${c.kind}:${c.targetDocumentType}:${c.targetDocumentId}:${JSON.stringify(c.metadata)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
