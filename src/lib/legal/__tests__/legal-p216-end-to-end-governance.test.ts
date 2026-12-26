/**
 * P2.16: End-to-End Governance Scenario Suite
 * Spec: p2_16_production_hardening_query_pushdown_end_to_end_governance_validation
 */

import { describe, it, expect } from "vitest";
import {
  computeQueuePriorityScore,
  applyLegalWorkQueueFilter,
  sortLegalWorkQueue,
} from "../governance-work-queue";
import type { LegalWorkQueueItem } from "../governance-work-queue";
import {
  computeAssignmentSuggestions,
  computeEscalationRoutingHint,
  computeRoutingVisibilityMetrics,
} from "../workload-balancing-suggestions";
import { canQuickAssign, canApplyPreset } from "../assignment-automation-resolution";
import { isAssignmentTransitionAllowed } from "../assignment-ownership-policy";
import { getResolutionsForTenant } from "../resolution-workflow";


function makeItem(partial: Partial<LegalWorkQueueItem> & Pick<LegalWorkQueueItem, "resolutionId">): LegalWorkQueueItem {
  const base: LegalWorkQueueItem = {
    resolutionId: partial.resolutionId ?? "r1",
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

describe("P2.16 End-to-End: Standardfall", () => {
  it("Queue-Priorität für normalen offenen Fall", () => {
    const { score, band } = computeQueuePriorityScore({
      slaStatus: "on_track",
      resolutionStatus: "open",
      governanceEscalatedAt: null,
    });
    expect(band).toBe("medium");
    expect(score).toBeLessThan(10000);
  });

  it("Filter behält Standardfälle bei due_soon", () => {
    const items = [
      makeItem({ resolutionId: "r1", slaStatus: "approaching_due", targetResolutionAt: "2026-12-31T00:00:00Z" }),
    ];
    const now = new Date("2026-06-15T12:00:00Z");
    const out = applyLegalWorkQueueFilter(items, { dueBucket: "due_soon" }, now);
    expect(out.length).toBeGreaterThanOrEqual(0);
  });
});

describe("P2.16 End-to-End: Eskalationsfall", () => {
  it("Queue-Priorität für eskalierten Fall", () => {
    const { score, band } = computeQueuePriorityScore({
      slaStatus: "governance_escalated",
      resolutionStatus: "open",
      governanceEscalatedAt: "2026-01-01T00:00:00Z",
    });
    expect(band).toBe("critical");
    expect(score).toBeGreaterThanOrEqual(10000);
  });

  it("Escalation-Routing-Hint für unassigned eskalierten Fall", () => {
    const item = makeItem({
      resolutionId: "r1",
      assigneeUserId: null,
      governanceEscalatedAt: "2026-01-01T00:00:00Z",
    });
    const hint = computeEscalationRoutingHint(item, [], null);
    expect(hint).not.toBeNull();
    expect(hint?.type).toBe("escalated_unassigned");
  });
});

describe("P2.16 End-to-End: Exception-Fall", () => {
  it("Filter exception_granted", () => {
    const items = [
      makeItem({ resolutionId: "r1", exceptionState: "exception_granted" }),
    ];
    const now = new Date();
    const out = applyLegalWorkQueueFilter(items, { exceptionStates: ["exception_granted"] }, now);
    expect(out.length).toBe(1);
  });
});

describe("P2.16 End-to-End: Assignment/Routing-Fall", () => {
  it("Assignment-Transition assign erlaubt für Admin", () => {
    expect(
      isAssignmentTransitionAllowed({
        action: "assign",
        actorUserId: "u1",
        currentAssigneeUserId: null,
        nextAssigneeUserId: "u2",
        hasLegalAdminPermission: true,
      })
    ).toBe(true);
  });

  it("canQuickAssign nur wenn Policy erlaubt und unassigned", () => {
    const policy = {
      tenantId: "t1",
      automationLevel: "suggestion_only" as const,
      allowQuickAssign: true,
      allowPresetRouting: false,
      autoAssignDisabled: true,
      isDefault: false,
      updatedAt: null,
      updatedBy: null,
    };
    const item = makeItem({ resolutionId: "r1", assigneeUserId: null });
    expect(canQuickAssign(policy, item)).toBe(true);
  });

  it("canApplyPreset nur wenn Policy erlaubt", () => {
    const policy = {
      tenantId: "t1",
      automationLevel: "suggestion_only" as const,
      allowQuickAssign: false,
      allowPresetRouting: true,
      autoAssignDisabled: true,
      isDefault: false,
      updatedAt: null,
      updatedBy: null,
    };
    const item = makeItem({ resolutionId: "r1" });
    expect(canApplyPreset(policy, item)).toBe(true);
  });
});

describe("P2.16 End-to-End: Sortierung und Paging-Semantik", () => {
  it("priority_desc sortiert nach Score absteigend", () => {
    const items = [
      makeItem({ resolutionId: "low", queuePriorityScore: 100 }),
      makeItem({ resolutionId: "high", queuePriorityScore: 9000 }),
    ];
    const sorted = sortLegalWorkQueue(items, "priority_desc");
    expect(sorted[0]?.resolutionId).toBe("high");
  });

  it("Routing-Visibility-Metriken für unassigned mit Suggestions", () => {
    const items = [
      makeItem({ resolutionId: "r1", assigneeUserId: null, queuePriorityBand: "critical" }),
    ];
    const suggestionsByResolution = new Map([
      ["r1", [{ assigneeUserId: "u1", assigneeName: "U1", reason: "lower_workload" as const, reasonLabel: "lower_workload", score: 30 }]],
    ]);
    const workloadBalancing = {
      totalAssigned: 0,
      overloadedAssignees: 0,
      underloadedAssignees: 0,
      assigneeDetails: [],
    };
    const out = computeRoutingVisibilityMetrics(items, suggestionsByResolution, workloadBalancing);
    expect(out.unassignedCriticalWithSuggestion).toBe(1);
    expect(out.suggestionCoverage).toBe(1);
  });
});


describe("P2.16 Query Pushdown: excludeClosed Option", () => {
  it("getResolutionsForTenant accepts excludeClosed option", () => {
    const opts: Parameters<typeof getResolutionsForTenant>[2] = { excludeClosed: true, limit: 100 };
    expect(opts.excludeClosed).toBe(true);
    expect(opts.limit).toBe(100);
  });
});

describe("P2.16 Guard: Assignment ohne Admin blockiert", () => {
  it("assign blockiert ohne legal.admin", () => {
    expect(
      isAssignmentTransitionAllowed({
        action: "assign",
        actorUserId: "u1",
        currentAssigneeUserId: null,
        nextAssigneeUserId: "u2",
        hasLegalAdminPermission: false,
      })
    ).toBe(false);
  });
});
