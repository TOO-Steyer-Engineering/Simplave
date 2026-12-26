/**
 * P42k: Central report builder – assembles compliance & audit report from P42f-P42i outputs.
 */

import type {
  DocumentComplianceAuditReport,
  DocumentReportSection,
  DocumentReportSummary,
  DocumentReportSectionKind,
  DocumentReportSeverity,
  DocumentReportBuildContext,
} from "./document-report-types";

const SECTION_ORDER: DocumentReportSectionKind[] = [
  "header",
  "readiness",
  "compliance_matrix",
  "policy_visibility",
  "audit_trace",
  "chain_state",
  "consequence_summary",
  "timeline",
  "decision_history",
  "provenance",
];

export function getReportSectionOrder(): DocumentReportSectionKind[] {
  return [...SECTION_ORDER];
}

export function buildDocumentReportSections(ctx: DocumentReportBuildContext): DocumentReportSection[] {
  const sections: DocumentReportSection[] = [];

  sections.push({
    kind: "header",
    titleKey: "documentReportSections.header",
    severity: "info",
    visible: true,
    data: { documentType: ctx.documentType, documentId: ctx.documentId, currentStatus: ctx.currentStatus },
    order: SECTION_ORDER.indexOf("header"),
  });

  sections.push({
    kind: "readiness",
    titleKey: "documentReportSections.readiness",
    severity: ctx.readinessReady ? "ok" : "high",
    visible: true,
    data: { ready: ctx.readinessReady },
    order: SECTION_ORDER.indexOf("readiness"),
  });

  if (ctx.complianceMatrix) {
    const overallReady = ctx.complianceMatrix.overallReady;
    sections.push({
      kind: "compliance_matrix",
      titleKey: "documentReportSections.compliance_matrix",
      severity: overallReady ? "ok" : "high",
      visible: true,
      data: ctx.complianceMatrix,
      order: SECTION_ORDER.indexOf("compliance_matrix"),
    });
  }

  if (ctx.policyVisibility) {
    sections.push({
      kind: "policy_visibility",
      titleKey: "documentReportSections.policy_visibility",
      severity: "info",
      visible: true,
      data: ctx.policyVisibility,
      order: SECTION_ORDER.indexOf("policy_visibility"),
    });
  }

  if (ctx.auditTrace) {
    sections.push({
      kind: "audit_trace",
      titleKey: "documentReportSections.audit_trace",
      severity: ctx.auditTrace.finalDecision !== "allowed" ? "high" : "ok",
      visible: true,
      data: ctx.auditTrace,
      order: SECTION_ORDER.indexOf("audit_trace"),
    });
  }

  if (ctx.chainEvaluation) {
    sections.push({
      kind: "chain_state",
      titleKey: "documentReportSections.chain_state",
      severity: ctx.chainEvaluation.chainReady ? "ok" : "high",
      visible: true,
      data: ctx.chainEvaluation,
      order: SECTION_ORDER.indexOf("chain_state"),
    });
  }

  if (ctx.consequenceSummary) {
    const hasFails = ctx.consequenceSummary.totalFailed > 0;
    sections.push({
      kind: "consequence_summary",
      titleKey: "documentReportSections.consequence_summary",
      severity: hasFails ? "critical" : "ok",
      visible: true,
      data: ctx.consequenceSummary,
      order: SECTION_ORDER.indexOf("consequence_summary"),
    });
  }

  if (ctx.timelineEvents.length > 0) {
    sections.push({
      kind: "timeline",
      titleKey: "documentReportSections.timeline",
      severity: "info",
      visible: true,
      data: ctx.timelineEvents,
      order: SECTION_ORDER.indexOf("timeline"),
    });
  }

  if (ctx.decisionHistory.length > 0) {
    sections.push({
      kind: "decision_history",
      titleKey: "documentReportSections.decision_history",
      severity: "info",
      visible: true,
      data: ctx.decisionHistory,
      order: SECTION_ORDER.indexOf("decision_history"),
    });
  }

  if (ctx.provenanceSummary) {
    sections.push({
      kind: "provenance",
      titleKey: "documentReportSections.provenance",
      severity: "info",
      visible: true,
      data: ctx.provenanceSummary,
      order: SECTION_ORDER.indexOf("provenance"),
    });
  }

  return sections.sort((a, b) => a.order - b.order);
}

export function summarizeDocumentReport(sections: DocumentReportSection[]): DocumentReportSummary {
  const bySectionKind: Record<string, DocumentReportSeverity> = {};
  let totalIssues = 0;
  let worstSeverity: DocumentReportSeverity = "ok";

  const severityRank: Record<string, number> = { critical: 5, high: 4, medium: 3, low: 2, info: 1, ok: 0 };

  for (const s of sections) {
    bySectionKind[s.kind] = s.severity;
    if (severityRank[s.severity] > severityRank[worstSeverity]) {
      worstSeverity = s.severity;
    }
    if (s.severity !== "ok" && s.severity !== "info") {
      totalIssues++;
    }
  }

  return {
    totalSections: sections.length,
    totalIssues,
    overallSeverity: worstSeverity,
    bySectionKind,
  };
}

export function buildDocumentComplianceAuditReport(ctx: DocumentReportBuildContext): DocumentComplianceAuditReport {
  const sections = buildDocumentReportSections(ctx);
  const summary = summarizeDocumentReport(sections);

  return {
    header: {
      documentType: ctx.documentType,
      documentId: ctx.documentId,
      documentStatus: ctx.currentStatus,
      reportKind: "compliance_audit",
      generatedAt: new Date().toISOString(),
      generatedBy: ctx.generatedBy,
      visibilityScope: "internal",
    },
    sections,
    summary,
  };
}

export function buildCompactDocumentReport(ctx: DocumentReportBuildContext): DocumentComplianceAuditReport {
  const compactKinds: DocumentReportSectionKind[] = ["header", "readiness", "compliance_matrix", "chain_state"];
  const allSections = buildDocumentReportSections(ctx);
  const filtered = allSections.filter((s) => compactKinds.includes(s.kind));
  const summary = summarizeDocumentReport(filtered);

  return {
    header: {
      documentType: ctx.documentType,
      documentId: ctx.documentId,
      documentStatus: ctx.currentStatus,
      reportKind: "compact_summary",
      generatedAt: new Date().toISOString(),
      generatedBy: ctx.generatedBy,
      visibilityScope: "internal",
    },
    sections: filtered,
    summary,
  };
}
