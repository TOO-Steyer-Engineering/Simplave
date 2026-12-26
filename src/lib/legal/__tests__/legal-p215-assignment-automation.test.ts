/**
 * P2.15: Assignment Automation Policies, Routing Presets & Triage Playbooks
 */

import { describe, it, expect } from "vitest";
import {
  resolveApplicablePreset,
  resolveApplicablePlaybook,
  canQuickAssign,
  canApplyPreset,
} from "../assignment-automation-resolution";
import type { LegalWorkQueueItem } from "../governance-work-queue";
import type { RoutingPreset, TriagePlaybook, EffectiveAssignmentAutomationPolicy } from "../assignment-automation-types";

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

const defaultPolicy: EffectiveAssignmentAutomationPolicy = {
  tenantId: "t1",
  automationLevel: "suggestion_only",
  allowQuickAssign: false,
  allowPresetRouting: false,
  autoAssignDisabled: true,
  isDefault: true,
  updatedAt: null,
  updatedBy: null,
};

describe("P2.15 canQuickAssign", () => {
  it("returns false when allowQuickAssign is false", () => {
    const item = makeItem({ resolutionId: "r1", assigneeUserId: null });
    expect(canQuickAssign(defaultPolicy, item)).toBe(false);
  });

  it("returns true when allowQuickAssign is true and item unassigned", () => {
    const policy = { ...defaultPolicy, allowQuickAssign: true };
    const item = makeItem({ resolutionId: "r1", assigneeUserId: null });
    expect(canQuickAssign(policy, item)).toBe(true);
  });

  it("returns false when item is already assigned", () => {
    const policy = { ...defaultPolicy, allowQuickAssign: true };
    const item = makeItem({ resolutionId: "r1", assigneeUserId: "u1" });
    expect(canQuickAssign(policy, item)).toBe(false);
  });
});

describe("P2.15 canApplyPreset", () => {
  it("returns false when allowPresetRouting is false", () => {
    const item = makeItem({ resolutionId: "r1" });
    expect(canApplyPreset(defaultPolicy, item)).toBe(false);
  });

  it("returns true when allowPresetRouting is true", () => {
    const policy = { ...defaultPolicy, allowPresetRouting: true };
    const item = makeItem({ resolutionId: "r1" });
    expect(canApplyPreset(policy, item)).toBe(true);
  });
});

describe("P2.15 resolveApplicablePreset", () => {
  const preset: RoutingPreset = {
    id: "p1",
    tenantId: "t1",
    createdBy: "u1",
    name: "Escalated",
    visibility: "tenant",
    config: { caseTypes: ["snapshot_review"], governanceState: "escalated" },
    createdAt: "",
    updatedAt: "",
  };

  it("returns false when caseType mismatch", () => {
    const item = makeItem({ resolutionId: "r1", caseType: "exception" });
    expect(resolveApplicablePreset(preset, item, new Date())).toBe(false);
  });

  it("returns false when governanceState escalated but item not escalated", () => {
    const item = makeItem({ resolutionId: "r1", caseType: "snapshot_review", governanceEscalatedAt: null });
    expect(resolveApplicablePreset(preset, item, new Date())).toBe(false);
  });

  it("returns true when all conditions match", () => {
    const item = makeItem({
      resolutionId: "r1",
      caseType: "snapshot_review",
      governanceEscalatedAt: "2025-01-01T00:00:00Z",
    });
    expect(resolveApplicablePreset(preset, item, new Date())).toBe(true);
  });
});

describe("P2.15 resolveApplicablePlaybook", () => {
  const playbook: TriagePlaybook = {
    id: "pb1",
    tenantId: "t1",
    createdBy: "u1",
    name: "Overdue Triage",
    visibility: "tenant",
    config: {
      applicabilityConditions: { dueBucket: "overdue" },
      recommendedActions: ["assign", "review"],
    },
    createdAt: "",
    updatedAt: "",
  };

  it("returns true when no applicabilityConditions", () => {
    const pb: TriagePlaybook = { ...playbook, config: {} };
    const item = makeItem({ resolutionId: "r1" });
    expect(resolveApplicablePlaybook(pb, item, new Date())).toBe(true);
  });

  it("returns false when dueBucket overdue but item on_track", () => {
    const item = makeItem({ resolutionId: "r1", slaStatus: "on_track" });
    expect(resolveApplicablePlaybook(playbook, item, new Date())).toBe(false);
  });

  it("returns true when dueBucket overdue and item overdue", () => {
    const item = makeItem({ resolutionId: "r1", slaStatus: "overdue" });
    expect(resolveApplicablePlaybook(playbook, item, new Date())).toBe(true);
  });
});
