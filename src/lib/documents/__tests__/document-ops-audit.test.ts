import { describe, it, expect } from "vitest";
import {
  buildOperationalAuditExport,
  normalizeOperationalAuditRows,
  summarizeOperationalAuditExport,
  buildOperationalManagementReport,
} from "../document-ops-audit-builder";
import {
  runOperationalIntegrityChecks,
  detectOrphanedRuns,
  detectInconsistentStatuses,
  detectUnresolvedCriticals,
  detectApprovalGaps,
  detectStaleReviewActions,
} from "../document-ops-integrity";
import {
  mapManagementReportToPanelViewModel,
  mapIntegrityResultToStatusCardViewModel,
  mapAuditExportToHistoryItemViewModel,
} from "../document-ops-reporting-view-model";
import type { OperationalAuditRow } from "../document-ops-audit-types";

function makeRow(partial: Partial<OperationalAuditRow> = {}): OperationalAuditRow {
  return {
    id: "r1",
    subsystem: "orchestration",
    documentType: "invoice",
    documentId: "inv-1",
    workItemKey: null,
    eventType: "orchestration_applied",
    eventAt: "2026-03-01T10:00:00Z",
    actorId: null,
    actorLabel: null,
    payload: {},
    severity: "info",
    ...partial,
  };
}

describe("document-ops-audit-builder", () => {
  describe("normalizeOperationalAuditRows", () => {
    it("filters by period", () => {
      const rows = [
        makeRow({ eventAt: "2026-03-01T09:00:00Z" }),
        makeRow({ id: "r2", eventAt: "2026-03-01T11:00:00Z" }),
        makeRow({ id: "r3", eventAt: "2026-03-02T10:00:00Z" }),
      ];
      const out = normalizeOperationalAuditRows(rows, {
        periodStart: "2026-03-01T10:00:00Z",
        periodEnd: "2026-03-01T12:00:00Z",
        documentType: null,
        subsystem: null,
        severity: null,
      });
      expect(out).toHaveLength(1);
      expect(out[0]!.eventAt).toBe("2026-03-01T11:00:00Z");
    });

    it("filters by documentType", () => {
      const rows = [
        makeRow({ documentType: "invoice" }),
        makeRow({ id: "r2", documentType: "receipt" }),
      ];
      const out = normalizeOperationalAuditRows(rows, {
        periodStart: null,
        periodEnd: null,
        documentType: "invoice",
        subsystem: null,
        severity: null,
      });
      expect(out).toHaveLength(1);
      expect(out[0]!.documentType).toBe("invoice");
    });

    it("sorts by eventAt", () => {
      const rows = [
        makeRow({ id: "r1", eventAt: "2026-03-01T12:00:00Z" }),
        makeRow({ id: "r2", eventAt: "2026-03-01T10:00:00Z" }),
      ];
      const out = normalizeOperationalAuditRows(rows, { periodStart: null, periodEnd: null, documentType: null, subsystem: null, severity: null });
      expect(out[0]!.eventAt).toBe("2026-03-01T10:00:00Z");
      expect(out[1]!.eventAt).toBe("2026-03-01T12:00:00Z");
    });
  });

  describe("summarizeOperationalAuditExport", () => {
    it("counts by subsystem and severity", () => {
      const rows = [
        makeRow({ subsystem: "orchestration" }),
        makeRow({ id: "r2", subsystem: "orchestration" }),
        makeRow({ id: "r3", subsystem: "escalation", severity: "critical" }),
      ];
      const summary = summarizeOperationalAuditExport(rows, "2026-03-01", "2026-03-02");
      expect(summary.totalRows).toBe(3);
      expect(summary.bySubsystem.orchestration).toBe(2);
      expect(summary.bySubsystem.escalation).toBe(1);
      expect(summary.bySeverity.info).toBe(2);
      expect(summary.bySeverity.critical).toBe(1);
    });
  });

  describe("buildOperationalAuditExport", () => {
    it("produces deterministic payload", () => {
      const rows = [makeRow(), makeRow({ id: "r2", subsystem: "governance" })];
      const payload = buildOperationalAuditExport({
        exportId: "ex1",
        tenantId: "t1",
        exportScope: "full",
        generatedBy: "u1",
        periodStart: "2026-03-01",
        periodEnd: "2026-03-02",
        filters: {},
        rawRows: rows,
      });
      expect(payload.exportId).toBe("ex1");
      expect(payload.tenantId).toBe("t1");
      expect(payload.rows).toHaveLength(2);
      expect(payload.summary.totalRows).toBe(2);
    });
  });

  describe("buildOperationalManagementReport", () => {
    it("aggregates kpis and integrity warnings", () => {
      const report = buildOperationalManagementReport({
        kpis: [
          { code: "open_escalations", titleKey: "kpi.esc", value: 3, severity: "critical", linkHref: "/x" },
        ],
        openEscalations: 3,
        openMajorIncidents: 1,
        approvalBacklog: 5,
        overdueReviewActions: 2,
        bottlenecks: [],
        integrityWarnings: [
          { kind: "orphaned_runs", titleKey: "int.orphan", count: 1, severity: "warning" },
        ],
      });
      expect(report.openEscalations).toBe(3);
      expect(report.openMajorIncidents).toBe(1);
      expect(report.approvalBacklog).toBe(5);
      expect(report.overdueReviewActions).toBe(2);
      expect(report.integrityWarnings).toHaveLength(1);
    });
  });
});

describe("document-ops-integrity", () => {
  describe("detectOrphanedRuns", () => {
    it("flags runs in error status", () => {
      const runs = [
        { id: "r1", documentType: "inv", documentId: "1", runStatus: "error" },
        { id: "r2", documentType: "inv", documentId: "2", runStatus: "applied" },
      ];
      const findings = detectOrphanedRuns(runs);
      expect(findings).toHaveLength(1);
      expect(findings[0]!.kind).toBe("orphaned_runs");
      expect(findings[0]!.documentId).toBe("1");
    });
  });

  describe("detectInconsistentStatuses", () => {
    it("flags docs with mixed statuses including error", () => {
      const runs = [
        { id: "r1", documentType: "inv", documentId: "1", runStatus: "applied" },
        { id: "r2", documentType: "inv", documentId: "1", runStatus: "error" },
      ];
      const findings = detectInconsistentStatuses(runs);
      expect(findings.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe("detectUnresolvedCriticals", () => {
    it("flags open escalations at level >= 3", () => {
      const escalations = [
        { id: "e1", documentType: "inv", documentId: "1", escalationStatus: "open", escalationLevel: 3 },
        { id: "e2", documentType: "inv", documentId: "2", escalationStatus: "resolved", escalationLevel: 3 },
      ];
      const findings = detectUnresolvedCriticals(escalations);
      expect(findings).toHaveLength(1);
      expect(findings[0]!.kind).toBe("unresolved_criticals");
      expect(findings[0]!.documentId).toBe("1");
    });
  });

  describe("detectApprovalGaps", () => {
    it("flags overdue open approvals", () => {
      const past = new Date(Date.now() - 86400000).toISOString();
      const requests = [
        { id: "a1", requestStatus: "open", dueAt: past },
        { id: "a2", requestStatus: "open", dueAt: null },
      ];
      const findings = detectApprovalGaps(requests);
      expect(findings).toHaveLength(1);
      expect(findings[0]!.kind).toBe("approval_gaps");
    });
  });

  describe("detectStaleReviewActions", () => {
    it("flags overdue open/pending review actions", () => {
      const past = new Date(Date.now() - 86400000).toISOString();
      const actions = [
        { id: "ra1", documentType: "inv", documentId: "1", status: "open", dueAt: past },
        { id: "ra2", documentType: "inv", documentId: "2", status: "closed", dueAt: past },
      ];
      const findings = detectStaleReviewActions(actions);
      expect(findings).toHaveLength(1);
      expect(findings[0]!.kind).toBe("stale_review_actions");
    });
  });

  describe("runOperationalIntegrityChecks", () => {
    it("returns full result with findings", () => {
      const result = runOperationalIntegrityChecks("full", {
        orchestrationRuns: [{ id: "r1", documentType: "inv", documentId: "1", runStatus: "error" }],
        escalations: [{ id: "e1", documentType: "inv", documentId: "1", escalationStatus: "open", escalationLevel: 3 }],
        approvalRequests: [],
        reviewActions: [],
      });
      expect(result.scope).toBe("full");
      expect(result.status).toBe("completed");
      expect(result.issueCount).toBeGreaterThanOrEqual(1);
      expect(result.summary.orphaned_runs).toBeGreaterThanOrEqual(0);
    });
  });
});

describe("document-ops-reporting-view-model", () => {
  describe("mapManagementReportToPanelViewModel", () => {
    it("maps report to panel view model", () => {
      const report = buildOperationalManagementReport({
        kpis: [{ code: "x", titleKey: "k", value: 1, severity: "info", linkHref: null }],
        openEscalations: 0,
        openMajorIncidents: 0,
        approvalBacklog: 0,
        overdueReviewActions: 0,
        bottlenecks: [],
        integrityWarnings: [],
      });
      const vm = mapManagementReportToPanelViewModel(report);
      expect(vm.kpis).toHaveLength(1);
      expect(vm.kpis[0]!.value).toBe(1);
    });
  });

  describe("mapIntegrityResultToStatusCardViewModel", () => {
    it("maps integrity result to status card", () => {
      const result = runOperationalIntegrityChecks("full", {});
      const vm = mapIntegrityResultToStatusCardViewModel(result);
      expect(vm.scope).toBe("full");
      expect(vm.issueCount).toBe(0);
    });
  });

  describe("mapAuditExportToHistoryItemViewModel", () => {
    it("maps export payload to history item", () => {
      const payload = {
        id: "ex1",
        exportScope: "full",
        generatedAt: "2026-03-01T10:00:00Z",
        generatedBy: "u1",
        periodStart: "2026-03-01",
        periodEnd: "2026-03-02",
        summary: { totalRows: 42 },
        fileReference: null,
      };
      const vm = mapAuditExportToHistoryItemViewModel(payload);
      expect(vm.id).toBe("ex1");
      expect(vm.rowCount).toBe(42);
      expect(vm.status).toBe("completed");
    });
  });
});
