/**
 * P42k: Central type contract for exportable compliance & audit reports.
 * Document-type agnostic, stable codes, i18n-ready.
 */

import type { DocumentComplianceMatrix, DocumentPolicyVisibilityItem } from "./document-compliance-types";
import type { DocumentAuditTrace } from "./document-compliance-types";
import type { DocumentChainEvaluation, DocumentConsequenceSummary } from "./document-chain-enforcement-types";
import type { DocumentTimelineEvent, DocumentDecisionHistoryEntry, DocumentProvenanceSummary } from "./document-timeline-types";

export type DocumentReportKind = "compliance_audit" | "compact_summary";

export type DocumentReportFormat = "pdf" | "csv" | "print" | "json";

export type DocumentReportSectionKind =
  | "header"
  | "readiness"
  | "compliance_matrix"
  | "policy_visibility"
  | "audit_trace"
  | "chain_state"
  | "consequence_summary"
  | "timeline"
  | "decision_history"
  | "provenance";

export type DocumentReportSeverity = "critical" | "high" | "medium" | "low" | "info" | "ok";

export type DocumentReportVisibilityScope = "internal" | "external" | "audit";

export type DocumentReportSnapshotStatus = "created" | "exported" | "archived" | "failed";

export type DocumentReportFilterKey = "sectionKind" | "severity" | "format";

export type DocumentReportSection = {
  kind: DocumentReportSectionKind;
  titleKey: string;
  severity: DocumentReportSeverity;
  visible: boolean;
  data: unknown;
  order: number;
};

export type DocumentReportHeader = {
  documentType: string;
  documentId: string;
  documentStatus: string;
  reportKind: DocumentReportKind;
  generatedAt: string;
  generatedBy: string | null;
  visibilityScope: DocumentReportVisibilityScope;
};

export type DocumentReportSummary = {
  totalSections: number;
  totalIssues: number;
  overallSeverity: DocumentReportSeverity;
  bySectionKind: Record<string, DocumentReportSeverity>;
};

export type DocumentComplianceAuditReport = {
  header: DocumentReportHeader;
  sections: DocumentReportSection[];
  summary: DocumentReportSummary;
};

export type DocumentReportExportResult = {
  success: boolean;
  format: DocumentReportFormat;
  errorCode: string | null;
  exportedAt: string;
  data: string | null;
  fileName: string | null;
};

export type DocumentReportSnapshotMeta = {
  id: string;
  tenantId: string;
  documentType: string;
  documentId: string;
  reportKind: DocumentReportKind;
  reportFormat: DocumentReportFormat;
  createdBy: string;
  createdAt: string;
  status: DocumentReportSnapshotStatus;
};

export type DocumentReportBuildContext = {
  documentType: string;
  documentId: string;
  currentStatus: string;
  complianceMatrix: DocumentComplianceMatrix | null;
  auditTrace: DocumentAuditTrace | null;
  policyVisibility: { items: DocumentPolicyVisibilityItem[] } | null;
  chainEvaluation: DocumentChainEvaluation | null;
  consequenceSummary: DocumentConsequenceSummary | null;
  timelineEvents: DocumentTimelineEvent[];
  decisionHistory: DocumentDecisionHistoryEntry[];
  provenanceSummary: DocumentProvenanceSummary | null;
  readinessReady: boolean;
  generatedBy: string | null;
};
