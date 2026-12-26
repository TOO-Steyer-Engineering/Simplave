/**
 * P42p: Declarative SLA policy model.
 */

import type { DocumentSlaRule, SlaRuleCode, DocumentSlaBuildContext } from "./document-sla-types";

const ALL_DOC_TYPES = ["payment_confirmation", "receipt", "expense_receipt", "dunning", "delivery_note", "proforma_invoice"];

const SLA_RULES: DocumentSlaRule[] = [
  { code: "response_critical", targetKind: "response", documentTypes: ALL_DOC_TYPES, severities: ["critical"], targetHours: 2, description: "2h response for critical issues" },
  { code: "response_high", targetKind: "response", documentTypes: ALL_DOC_TYPES, severities: ["high"], targetHours: 8, description: "8h response for high severity" },
  { code: "response_medium", targetKind: "response", documentTypes: ALL_DOC_TYPES, severities: ["medium"], targetHours: 24, description: "24h response for medium severity" },
  { code: "response_low", targetKind: "response", documentTypes: ALL_DOC_TYPES, severities: ["low"], targetHours: 72, description: "72h response for low severity" },
  { code: "resolution_critical", targetKind: "resolution", documentTypes: ALL_DOC_TYPES, severities: ["critical"], targetHours: 8, description: "8h resolution for critical issues" },
  { code: "resolution_high", targetKind: "resolution", documentTypes: ALL_DOC_TYPES, severities: ["high"], targetHours: 24, description: "24h resolution for high severity" },
  { code: "resolution_medium", targetKind: "resolution", documentTypes: ALL_DOC_TYPES, severities: ["medium"], targetHours: 72, description: "72h resolution for medium severity" },
  { code: "resolution_low", targetKind: "resolution", documentTypes: ALL_DOC_TYPES, severities: ["low"], targetHours: 168, description: "168h resolution for low severity" },
];

export function getDocumentSlaRules(): DocumentSlaRule[] {
  return [...SLA_RULES];
}

export function resolveApplicableSlaRules(ctx: DocumentSlaBuildContext): DocumentSlaRule[] {
  return SLA_RULES.filter((r) => r.documentTypes.includes(ctx.documentType) && r.severities.includes(ctx.severity));
}

export function summarizeSlaPolicyCoverage(): { totalRules: number; byTargetKind: Record<string, number> } {
  const byTargetKind: Record<string, number> = {};
  for (const r of SLA_RULES) { byTargetKind[r.targetKind] = (byTargetKind[r.targetKind] ?? 0) + 1; }
  return { totalRules: SLA_RULES.length, byTargetKind };
}
