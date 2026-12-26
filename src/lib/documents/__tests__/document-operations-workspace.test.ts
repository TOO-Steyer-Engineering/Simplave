import { describe, it, expect } from "vitest";
import {
  buildDocumentOperationsWorkspace,
  resolveWorkspaceSections,
  resolveWorkspaceQuickActions,
  computeWorkspaceAttentionSummary,
  sortWorkspaceSections,
} from "../document-operations-workspace-builder";
import {
  resolveNextBestActions,
  groupActionsByUrgency,
  computeActionBlockedReason,
  computeActionAvailabilityBadge,
} from "../document-operations-next-actions";
import {
  mapWorkspaceToPanelViewModel,
} from "../document-operations-workspace-view-model";
import type {
  WorkspaceCompositionContext,
  OperatorStateSummary,
  WorkspaceQuickAction,
} from "../document-operations-workspace-types";

function makeContext(partial: Partial<WorkspaceCompositionContext> = {}): WorkspaceCompositionContext {
  return {
    documentType: "invoice",
    documentId: "inv-1",
    documentStatus: "draft",
    severity: null,
    ownershipState: "assigned",
    slaState: "ok",
    hasActiveMajorIncident: false,
    hasOpenEscalation: false,
    hasPendingApproval: false,
    hasActivePlaybook: false,
    userRoles: [],
    ...partial,
  };
}

function makeSummary(partial: Partial<OperatorStateSummary> = {}): OperatorStateSummary {
  return {
    slaRiskCount: 0,
    slaBreachCount: 0,
    unassignedCount: 0,
    criticalEscalationCount: 0,
    pendingApprovalCount: 0,
    activeIncidentCount: 0,
    overdueReviewActionCount: 0,
    integrityWarningCount: 0,
    ...partial,
  };
}

describe("document-operations-workspace-builder", () => {
  describe("resolveWorkspaceSections", () => {
    it("returns all canonical section groups", () => {
      const sections = resolveWorkspaceSections(makeContext());
      expect(sections.length).toBeGreaterThanOrEqual(10);
      const ids = sections.map((s) => s.id);
      expect(ids).toContain("overview");
      expect(ids).toContain("attention");
      expect(ids).toContain("action-center");
      expect(ids).toContain("governance");
      expect(ids).toContain("escalations");
      expect(ids).toContain("playbooks");
      expect(ids).toContain("collaboration");
      expect(ids).toContain("review-and-analytics");
      expect(ids).toContain("audit-and-reporting");
      expect(ids).toContain("history");
    });

    it("pins attention when sla breach or major incident", () => {
      const sections = resolveWorkspaceSections(makeContext({ slaState: "breach" }));
      const attention = sections.find((s) => s.id === "attention");
      expect(attention?.pinned).toBe(true);
    });
  });

  describe("sortWorkspaceSections", () => {
    it("puts pinned sections first", () => {
      const sections = resolveWorkspaceSections(makeContext({ slaState: "breach" }));
      const sorted = sortWorkspaceSections(sections, makeContext({ slaState: "breach" }));
      const firstPinned = sorted.findIndex((s) => s.pinned);
      const firstUnpinned = sorted.findIndex((s) => !s.pinned);
      if (firstPinned >= 0 && firstUnpinned >= 0) {
        expect(firstPinned).toBeLessThan(firstUnpinned);
      }
    });
  });

  describe("buildDocumentOperationsWorkspace", () => {
    it("produces deterministic workspace", () => {
      const workspace = buildDocumentOperationsWorkspace({
        context: makeContext(),
        attentionSummary: makeSummary(),
        quickActions: [],
      });
      expect(workspace.documentType).toBe("invoice");
      expect(workspace.documentId).toBe("inv-1");
      expect(workspace.sections.length).toBeGreaterThanOrEqual(10);
    });
  });
});

describe("document-operations-next-actions", () => {
  describe("computeActionBlockedReason", () => {
    it("returns majorIncidentActive when incident active", () => {
      const reason = computeActionBlockedReason(
        { actionType: "escalation_dismiss", requiresApproval: true },
        { hasActiveMajorIncident: true, hasOpenEscalation: false, hasPendingApproval: false, hasBreachedSla: false, hasActivePlaybook: false, severity: null, ownershipState: "assigned" }
      );
      expect(reason).toBe("operationWorkspace.blocked.majorIncidentActive");
    });

    it("returns null when no block", () => {
      const reason = computeActionBlockedReason(
        { actionType: "approve", requiresApproval: false },
        { hasActiveMajorIncident: false, hasOpenEscalation: false, hasPendingApproval: false, hasBreachedSla: false, hasActivePlaybook: false, severity: null, ownershipState: "assigned" }
      );
      expect(reason).toBeNull();
    });
  });

  describe("resolveNextBestActions", () => {
    it("groups by urgency and returns sorted", () => {
      const actions = resolveNextBestActions(
        { hasBreachedSla: true, hasOpenEscalation: false, hasPendingApproval: false, hasActiveMajorIncident: false, hasActivePlaybook: false, severity: null, ownershipState: "assigned" },
        [{ id: "a1", actionType: "approve", labelKey: "x" }]
      );
      expect(actions.length).toBe(1);
      expect(actions[0]!.urgency).toBe("critical");
    });
  });
});

describe("document-operations-workspace-view-model", () => {
  describe("mapWorkspaceToPanelViewModel", () => {
    it("maps workspace to panel view model", () => {
      const workspace = buildDocumentOperationsWorkspace({
        context: makeContext(),
        attentionSummary: makeSummary({ slaBreachCount: 1 }),
        quickActions: [],
      });
      const vm = mapWorkspaceToPanelViewModel(workspace, []);
      expect(vm.documentType).toBe("invoice");
      expect(vm.attentionRail.hasCritical).toBe(true);
      expect(vm.attentionRail.slaBreachCount).toBe(1);
    });
  });
});
