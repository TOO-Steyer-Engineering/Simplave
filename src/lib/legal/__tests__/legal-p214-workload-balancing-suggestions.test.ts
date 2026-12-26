/**
 * P2.14: Workload Balancing, Assignment Suggestions & Escalation Routing
 * Spec: p2_14_workload_balancing_assignment_suggestions_escalation_routing
 */

import { describe, it, expect } from "vitest";
import {
  computeWorkloadBalancingMetrics,
  computeAssignmentSuggestions,
  computeEscalationRoutingHint,
  computeRoutingVisibilityMetrics,
  OVERLOAD_THRESHOLD,
  UNDERLOAD_THRESHOLD,
} from "../workload-balancing-suggestions";
import type { LegalWorkQueueItem } from "../governance-work-queue";
import type { AssignableUser } from "../governance-work-queue";

function makeItem(partial: Partial<LegalWorkQueueItem> & Pick<LegalWorkQueueItem, "resolutionId">): LegalWorkQueueItem {
  const base: LegalWorkQueueItem = {
    resolutionId: partial.resolutionId,
    caseType: "snapshot_review",
    caseId: "case-1",
    resolutionStatus: "open",
    updatedAt: new Date().toISOString(),
    queuePriorityScore: 0,
    queuePriorityBand: "normal",
    slaStatus: "on_track",
    targetResolutionAt: null,
    overdueSince: null,
    governanceEscalatedAt: null,
    autoClosureEligible: false,
    slaIsVirtual: false,
    reviewStatus: null,
    exceptionState: "none",
    assigneeUserId: null,
    assigneeName: null,
    assigneeTeamKey: null,
    assignedBy: null,
    assignedAt: null,
    assignmentNote: null,
    ownershipState: "unassigned",
  };
  return { ...base, ...partial };
}

const assignableUsers: AssignableUser[] = [
  { id: "u1", label: "User One" },
  { id: "u2", label: "User Two" },
  { id: "u3", label: "User Three" },
];

describe("P2.14 Workload Balancing", () => {
  describe("computeWorkloadBalancingMetrics", () => {
    it("computes overloaded/underloaded from workloadByAssignee", () => {
      const items: LegalWorkQueueItem[] = [
        makeItem({ resolutionId: "r1", assigneeUserId: "u1" }),
        ...Array.from({ length: 20 }, (_, i) =>
          makeItem({ resolutionId: `r${i + 2}`, assigneeUserId: "u1" })
        ),
      ];
      const workloadByAssignee = [
        { assigneeUserId: "u1", assigneeName: "User One", activeCount: 21 },
        { assigneeUserId: "u2", assigneeName: "User Two", activeCount: 2 },
      ];
      const out = computeWorkloadBalancingMetrics(items, workloadByAssignee, 23);
      expect(out.overloadedAssignees).toBe(1);
      expect(out.underloadedAssignees).toBe(1);
      const u1 = out.assigneeDetails.find((d) => d.assigneeUserId === "u1");
      expect(u1?.isOverloaded).toBe(true);
      expect(u1?.assignedOpenCount).toBe(21);
      const u2 = out.assigneeDetails.find((d) => d.assigneeUserId === "u2");
      expect(u2?.isUnderloaded).toBe(true);
    });

    it("uses OVERLOAD_THRESHOLD and UNDERLOAD_THRESHOLD", () => {
      expect(OVERLOAD_THRESHOLD).toBe(15);
      expect(UNDERLOAD_THRESHOLD).toBe(3);
    });

    it("computes backlogShare correctly", () => {
      const workloadByAssignee = [
        { assigneeUserId: "u1", assigneeName: "User One", activeCount: 10 },
        { assigneeUserId: "u2", assigneeName: "User Two", activeCount: 10 },
      ];
      const out = computeWorkloadBalancingMetrics([], workloadByAssignee, 20);
      const u1 = out.assigneeDetails.find((d) => d.assigneeUserId === "u1");
      expect(u1?.backlogShare).toBe(0.5);
    });

    it("counts assignedCriticalCount and overdueAssignedCount from items", () => {
      const items: LegalWorkQueueItem[] = [
        makeItem({ resolutionId: "r1", assigneeUserId: "u1", queuePriorityBand: "critical" }),
        makeItem({ resolutionId: "r2", assigneeUserId: "u1", slaStatus: "overdue" }),
      ];
      const workloadByAssignee = [
        { assigneeUserId: "u1", assigneeName: "User One", activeCount: 2 },
      ];
      const out = computeWorkloadBalancingMetrics(items, workloadByAssignee, 2);
      const u1 = out.assigneeDetails.find((d) => d.assigneeUserId === "u1");
      expect(u1?.assignedCriticalCount).toBe(1);
      expect(u1?.overdueAssignedCount).toBe(1);
    });
  });

  describe("computeAssignmentSuggestions", () => {
    it("returns suggestions sorted by score descending", () => {
      const item = makeItem({ resolutionId: "r1", assigneeUserId: null });
      const workloadBalancing = {
        totalAssigned: 10,
        overloadedAssignees: 0,
        underloadedAssignees: 1,
        assigneeDetails: [
          { assigneeUserId: "u1", assigneeName: "User One", assignedOpenCount: 1, assignedCriticalCount: 0, overdueAssignedCount: 0, backlogShare: 0.1, isOverloaded: false, isUnderloaded: true },
          { assigneeUserId: "u2", assigneeName: "User Two", assignedOpenCount: 5, assignedCriticalCount: 0, overdueAssignedCount: 0, backlogShare: 0.5, isOverloaded: false, isUnderloaded: false },
        ],
      };
      const suggestions = computeAssignmentSuggestions("r1", item, assignableUsers, workloadBalancing, []);
      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions.length).toBeLessThanOrEqual(5);
      for (let i = 1; i < suggestions.length; i++) {
        expect(suggestions[i]!.score).toBeLessThanOrEqual(suggestions[i - 1]!.score);
      }
    });

    it("prefers underloaded assignees with higher score", () => {
      const item = makeItem({ resolutionId: "r1", assigneeUserId: null });
      const workloadBalancing = {
        totalAssigned: 10,
        overloadedAssignees: 0,
        underloadedAssignees: 1,
        assigneeDetails: [
          { assigneeUserId: "u1", assigneeName: "User One", assignedOpenCount: 1, assignedCriticalCount: 0, overdueAssignedCount: 0, backlogShare: 0.1, isOverloaded: false, isUnderloaded: true },
          { assigneeUserId: "u2", assigneeName: "User Two", assignedOpenCount: 9, assignedCriticalCount: 0, overdueAssignedCount: 0, backlogShare: 0.9, isOverloaded: false, isUnderloaded: false },
        ],
      };
      const suggestions = computeAssignmentSuggestions("r1", item, assignableUsers, workloadBalancing, []);
      const u1Sug = suggestions.find((s) => s.assigneeUserId === "u1");
      const u2Sug = suggestions.find((s) => s.assigneeUserId === "u2");
      expect(u1Sug).toBeDefined();
      expect(u1Sug?.reason).toBe("underloaded");
      if (u1Sug && u2Sug) {
        expect(u1Sug.score).toBeGreaterThanOrEqual(u2Sug.score);
      }
    });

    it("includes reasonLabel for explainability", () => {
      const item = makeItem({ resolutionId: "r1", assigneeUserId: null });
      const workloadBalancing = {
        totalAssigned: 5,
        overloadedAssignees: 0,
        underloadedAssignees: 2,
        assigneeDetails: [
          { assigneeUserId: "u1", assigneeName: "User One", assignedOpenCount: 1, assignedCriticalCount: 0, overdueAssignedCount: 0, backlogShare: 0.2, isOverloaded: false, isUnderloaded: true },
          { assigneeUserId: "u2", assigneeName: "User Two", assignedOpenCount: 2, assignedCriticalCount: 0, overdueAssignedCount: 0, backlogShare: 0.4, isOverloaded: false, isUnderloaded: true },
        ],
      };
      const suggestions = computeAssignmentSuggestions("r1", item, assignableUsers, workloadBalancing, []);
      suggestions.forEach((s) => {
        expect(s.reasonLabel).toBeDefined();
        expect(["lower_workload", "team_match", "escalated_unassigned", "underloaded", "last_known_team"]).toContain(s.reasonLabel);
      });
    });

    it("applies team_match when assigneeTeamKey matches teamKeysInUse", () => {
      const item = makeItem({ resolutionId: "r1", assigneeUserId: null, assigneeTeamKey: "team-a" });
      const workloadBalancing = {
        totalAssigned: 5,
        overloadedAssignees: 0,
        underloadedAssignees: 0,
        assigneeDetails: [
          { assigneeUserId: "u1", assigneeName: "User One", assignedOpenCount: 2, assignedCriticalCount: 0, overdueAssignedCount: 0, backlogShare: 0.4, isOverloaded: false, isUnderloaded: false },
        ],
      };
      const suggestions = computeAssignmentSuggestions("r1", item, assignableUsers, workloadBalancing, ["team-a"]);
      expect(suggestions.some((s) => s.reason === "team_match")).toBe(true);
    });
  });

  describe("computeEscalationRoutingHint", () => {
    it("returns null when item is already assigned", () => {
      const item = makeItem({ resolutionId: "r1", assigneeUserId: "u1" });
      const hint = computeEscalationRoutingHint(item, [], null);
      expect(hint).toBeNull();
    });

    it("returns escalated_unassigned when governanceEscalatedAt is set", () => {
      const item = makeItem({ resolutionId: "r1", assigneeUserId: null, governanceEscalatedAt: "2025-01-01T00:00:00Z" });
      const suggestions = [
        { assigneeUserId: "u1", assigneeName: "User One", reason: "lower_workload" as const, reasonLabel: "lower_workload", score: 30 },
      ];
      const hint = computeEscalationRoutingHint(item, suggestions, "team-a");
      expect(hint).not.toBeNull();
      expect(hint?.type).toBe("escalated_unassigned");
      expect(hint?.fallbackTeamKey).toBe("team-a");
    });

    it("returns critical_unassigned when critical and overdue", () => {
      const item = makeItem({ resolutionId: "r1", assigneeUserId: null, queuePriorityBand: "critical", slaStatus: "overdue" });
      const hint = computeEscalationRoutingHint(item, [], null);
      expect(hint).not.toBeNull();
      expect(hint?.type).toBe("critical_unassigned");
    });

    it("returns overdue_unassigned when overdue but not critical", () => {
      const item = makeItem({ resolutionId: "r1", assigneeUserId: null, queuePriorityBand: "normal", slaStatus: "overdue" });
      const hint = computeEscalationRoutingHint(item, [], null);
      expect(hint).not.toBeNull();
      expect(hint?.type).toBe("overdue_unassigned");
    });

    it("returns null when unassigned but on_track and not escalated", () => {
      const item = makeItem({ resolutionId: "r1", assigneeUserId: null, slaStatus: "on_track", governanceEscalatedAt: null });
      const hint = computeEscalationRoutingHint(item, [], null);
      expect(hint).toBeNull();
    });
  });

  describe("computeRoutingVisibilityMetrics", () => {
    it("counts overloadedAssignees from workloadBalancing", () => {
      const items: LegalWorkQueueItem[] = [makeItem({ resolutionId: "r1", assigneeUserId: null })];
      const suggestionsByResolution = new Map();
      const workloadBalancing = { totalAssigned: 20, overloadedAssignees: 2, underloadedAssignees: 0, assigneeDetails: [] };
      const out = computeRoutingVisibilityMetrics(items, suggestionsByResolution, workloadBalancing);
      expect(out.overloadedAssignees).toBe(2);
    });

    it("counts unassignedCriticalWithSuggestion when critical unassigned has suggestions", () => {
      const items: LegalWorkQueueItem[] = [makeItem({ resolutionId: "r1", assigneeUserId: null, queuePriorityBand: "critical" })];
      const suggestionsByResolution = new Map([
        ["r1", [{ assigneeUserId: "u1", assigneeName: "U1", reason: "lower_workload" as const, reasonLabel: "lower_workload", score: 30 }]],
      ]);
      const workloadBalancing = { totalAssigned: 0, overloadedAssignees: 0, underloadedAssignees: 0, assigneeDetails: [] };
      const out = computeRoutingVisibilityMetrics(items, suggestionsByResolution, workloadBalancing);
      expect(out.unassignedCriticalWithSuggestion).toBe(1);
    });

    it("counts routedEscalationsCount when escalated unassigned has suggestions", () => {
      const items: LegalWorkQueueItem[] = [makeItem({ resolutionId: "r1", assigneeUserId: null, governanceEscalatedAt: "2025-01-01T00:00:00Z" })];
      const suggestionsByResolution = new Map([
        ["r1", [{ assigneeUserId: "u1", assigneeName: "U1", reason: "escalated_unassigned" as const, reasonLabel: "escalated_unassigned", score: 40 }]],
      ]);
      const workloadBalancing = { totalAssigned: 0, overloadedAssignees: 0, underloadedAssignees: 0, assigneeDetails: [] };
      const out = computeRoutingVisibilityMetrics(items, suggestionsByResolution, workloadBalancing);
      expect(out.routedEscalationsCount).toBe(1);
    });

    it("computes suggestionCoverage as share of unassigned with suggestions", () => {
      const items: LegalWorkQueueItem[] = [
        makeItem({ resolutionId: "r1", assigneeUserId: null }),
        makeItem({ resolutionId: "r2", assigneeUserId: null }),
      ];
      const suggestionsByResolution = new Map([
        ["r1", [{ assigneeUserId: "u1", assigneeName: "U1", reason: "lower_workload" as const, reasonLabel: "lower_workload", score: 30 }]],
      ]);
      const workloadBalancing = { totalAssigned: 0, overloadedAssignees: 0, underloadedAssignees: 0, assigneeDetails: [] };
      const out = computeRoutingVisibilityMetrics(items, suggestionsByResolution, workloadBalancing);
      expect(out.suggestionCoverage).toBe(0.5);
    });

    it("returns suggestionCoverage 0 when no unassigned items", () => {
      const items: LegalWorkQueueItem[] = [makeItem({ resolutionId: "r1", assigneeUserId: "u1" })];
      const suggestionsByResolution = new Map();
      const workloadBalancing = { totalAssigned: 1, overloadedAssignees: 0, underloadedAssignees: 0, assigneeDetails: [] };
      const out = computeRoutingVisibilityMetrics(items, suggestionsByResolution, workloadBalancing);
      expect(out.suggestionCoverage).toBe(0);
    });
  });
});
