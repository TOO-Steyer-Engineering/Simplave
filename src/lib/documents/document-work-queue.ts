/**
 * P42l: Normalized work queue aggregator – turns domain outputs into a unified queue.
 */

import type {
  DocumentWorkItem,
  DocumentWorkQueueBuildContext,
  DocumentInboxSummary,
  DocumentWorkQueueStats,
  DocumentWorkItemPriority,
  DocumentQueueSortKey,
} from "./document-work-queue-types";

let wqIdCounter = 0;
function nextWqId(): string {
  return `wq_${Date.now()}_${++wqIdCounter}`;
}

const DOC_TYPE_BASE_PATH: Record<string, string> = {
  payment_confirmation: "/dashboard/finance/finance-core-payment-confirmations",
  receipt: "/dashboard/finance/finance-core-receipts",
  expense_receipt: "/dashboard/finance/finance-core-expense-receipts",
  dunning: "/dashboard/finance/finance-core-dunning",
  delivery_note: "/dashboard/finance/finance-core-delivery-notes",
  proforma_invoice: "/dashboard/finance/finance-core-proforma-invoices",
};

export function buildDocumentWorkQueue(contexts: DocumentWorkQueueBuildContext[]): DocumentWorkItem[] {
  const items: DocumentWorkItem[] = [];

  for (const ctx of contexts) {
    const basePath = DOC_TYPE_BASE_PATH[ctx.documentType] ?? `/dashboard/finance/${ctx.documentType}`;
    const link = { href: `${basePath}/${ctx.documentId}`, label: ctx.documentLabel };
    const now = new Date().toISOString();

    if (ctx.hasBlockingGuardIssues) {
      items.push({ id: nextWqId(), documentType: ctx.documentType, documentId: ctx.documentId, documentLabel: ctx.documentLabel, kind: "readiness_blocker", status: "open", priority: "high", severity: "high", sourceDomain: "readiness", exceptionCode: "blocking", exceptionCategory: "blocking", dueState: "no_due_date", titleKey: "documentWorkQueue.item.readiness_blocker", reasons: ctx.openReasonCodes.slice(0, 3).map((c) => ({ code: c, descriptionKey: `documentWorkQueue.reason.${c}` })), link, metadata: {}, createdAt: now });
    }

    if (!ctx.complianceReady) {
      items.push({ id: nextWqId(), documentType: ctx.documentType, documentId: ctx.documentId, documentLabel: ctx.documentLabel, kind: "compliance_issue", status: "open", priority: "high", severity: "high", sourceDomain: "compliance", exceptionCode: "policy_violation", exceptionCategory: "policy_violation", dueState: "no_due_date", titleKey: "documentWorkQueue.item.compliance_issue", reasons: ctx.openReasonCodes.slice(0, 3).map((c) => ({ code: c, descriptionKey: `documentWorkQueue.reason.${c}` })), link, metadata: {}, createdAt: now });
    }

    if (!ctx.chainReady) {
      items.push({ id: nextWqId(), documentType: ctx.documentType, documentId: ctx.documentId, documentLabel: ctx.documentLabel, kind: "chain_conflict", status: "open", priority: "high", severity: "high", sourceDomain: "chain_enforcement", exceptionCode: "chain_conflict", exceptionCategory: "chain_conflict", dueState: "no_due_date", titleKey: "documentWorkQueue.item.chain_conflict", reasons: [], link, metadata: {}, createdAt: now });
    }

    if (ctx.hasConsequenceFailures) {
      items.push({ id: nextWqId(), documentType: ctx.documentType, documentId: ctx.documentId, documentLabel: ctx.documentLabel, kind: "consequence_failure", status: "open", priority: "critical", severity: "critical", sourceDomain: "consequence", exceptionCode: "consequence_failure", exceptionCategory: "consequence_failure", dueState: "no_due_date", titleKey: "documentWorkQueue.item.consequence_failure", reasons: [], link, metadata: {}, createdAt: now });
    }

    for (const code of ctx.missingAttachmentCodes) {
      items.push({ id: nextWqId(), documentType: ctx.documentType, documentId: ctx.documentId, documentLabel: ctx.documentLabel, kind: "attachment_missing", status: "open", priority: "medium", severity: "medium", sourceDomain: "attachment", exceptionCode: "missing_required_data", exceptionCategory: "missing_required_data", dueState: "no_due_date", titleKey: "documentWorkQueue.item.attachment_missing", reasons: [{ code, descriptionKey: `documentWorkQueue.reason.${code}` }], link, metadata: { attachmentCode: code }, createdAt: now });
    }

    for (const esc of ctx.escalationCodes) {
      items.push({ id: nextWqId(), documentType: ctx.documentType, documentId: ctx.documentId, documentLabel: ctx.documentLabel, kind: "escalation", status: "open", priority: "critical", severity: "critical", sourceDomain: "escalation", exceptionCode: "escalation_required", exceptionCategory: "escalation_required", dueState: "no_due_date", titleKey: "documentWorkQueue.item.escalation", reasons: [{ code: esc, descriptionKey: `documentWorkQueue.reason.${esc}` }], link, metadata: {}, createdAt: now });
    }

    for (const fu of ctx.followUpKinds) {
      items.push({ id: nextWqId(), documentType: ctx.documentType, documentId: ctx.documentId, documentLabel: ctx.documentLabel, kind: "followup", status: "open", priority: "medium", severity: "medium", sourceDomain: "followup", exceptionCode: "followup_open", exceptionCategory: "followup_open", dueState: "no_due_date", titleKey: "documentWorkQueue.item.followup", reasons: [{ code: fu, descriptionKey: `documentWorkQueue.reason.${fu}` }], link, metadata: {}, createdAt: now });
    }
  }

  return items;
}

export function summarizeDocumentInbox(workItems: DocumentWorkItem[]): DocumentInboxSummary {
  return {
    stats: computeWorkQueueStats(workItems),
    exceptions: {
      totalExceptions: workItems.filter((i) => i.exceptionCategory !== "none").length,
      byCategory: countBy(workItems.filter((i) => i.exceptionCategory !== "none"), (i) => i.exceptionCategory),
      bySeverity: countBy(workItems, (i) => i.severity),
      topReasonCodes: [...new Set(workItems.flatMap((i) => i.reasons.map((r) => r.code)))].slice(0, 10),
    },
    workItems,
  };
}

export function groupDocumentWorkItemsByPriority(workItems: DocumentWorkItem[]): Record<string, DocumentWorkItem[]> {
  const grouped: Record<string, DocumentWorkItem[]> = {};
  for (const item of workItems) {
    if (!grouped[item.priority]) grouped[item.priority] = [];
    grouped[item.priority].push(item);
  }
  return grouped;
}

const PRIORITY_RANK: Record<DocumentWorkItemPriority, number> = { critical: 4, high: 3, medium: 2, low: 1 };
const SEVERITY_RANK: Record<string, number> = { critical: 5, high: 4, medium: 3, low: 2, info: 1 };

export function sortDocumentWorkItems(workItems: DocumentWorkItem[], sortKey: DocumentQueueSortKey): DocumentWorkItem[] {
  const sorted = [...workItems];
  switch (sortKey) {
    case "priority": return sorted.sort((a, b) => (PRIORITY_RANK[b.priority] ?? 0) - (PRIORITY_RANK[a.priority] ?? 0));
    case "severity": return sorted.sort((a, b) => (SEVERITY_RANK[b.severity] ?? 0) - (SEVERITY_RANK[a.severity] ?? 0));
    case "createdAt": return sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "documentType": return sorted.sort((a, b) => a.documentType.localeCompare(b.documentType));
    case "status": return sorted.sort((a, b) => a.status.localeCompare(b.status));
    default: return sorted;
  }
}

function computeWorkQueueStats(workItems: DocumentWorkItem[]): DocumentWorkQueueStats {
  return {
    totalItems: workItems.length,
    totalOpen: workItems.filter((i) => i.status === "open" || i.status === "in_progress").length,
    totalResolved: workItems.filter((i) => i.status === "resolved").length,
    byPriority: countBy(workItems, (i) => i.priority),
    bySeverity: countBy(workItems, (i) => i.severity),
    byDocumentType: countBy(workItems, (i) => i.documentType),
    bySourceDomain: countBy(workItems, (i) => i.sourceDomain),
    byDueState: countBy(workItems, (i) => i.dueState),
  };
}

function countBy<T>(items: T[], keyFn: (item: T) => string): Record<string, number> {
  const result: Record<string, number> = {};
  for (const item of items) {
    const key = keyFn(item);
    result[key] = (result[key] ?? 0) + 1;
  }
  return result;
}
