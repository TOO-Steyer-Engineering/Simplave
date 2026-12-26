import { describe, it, expect } from "vitest";
import {
  computeOperationalAdoptionState,
  detectAdoptionBlockers,
  resolveRecommendedNextAdoptionSteps,
  computeAdoptionBadge,
} from "../document-operations-adoption-engine";
import {
  buildAdoptionReasoningSummary,
  summarizeCheckpointDrivers,
  formatAdoptionNarrative,
} from "../document-operations-adoption-explain";
import {
  mapToProgramCard,
  mapToMilestoneTimeline,
  mapToCheckpointSummary,
} from "../document-operations-adoption-view-model";
import type {
  OperationOnboardingProgram,
  OperationAdoptionMilestone,
  OperationAdoptionCheckpoint,
} from "../document-operations-adoption-types";

function makeProgram(partial: Partial<OperationOnboardingProgram> = {}): OperationOnboardingProgram {
  return {
    id: "p1",
    tenantId: "t1",
    programCode: "PROG-1",
    title: "Test",
    status: "active",
    scope: {},
    milestoneConfig: {},
    createdBy: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

function makeMilestone(partial: Partial<OperationAdoptionMilestone> = {}): OperationAdoptionMilestone {
  return {
    id: "m1",
    tenantId: "t1",
    programId: "p1",
    milestoneOrder: 1,
    milestoneCode: "M1",
    milestoneType: "baseline",
    status: "completed",
    requirementConfig: {},
    completedAt: "2026-01-02",
    updatedAt: "2026-01-02",
    ...partial,
  };
}

function makeCheckpoint(partial: Partial<OperationAdoptionCheckpoint> = {}): OperationAdoptionCheckpoint {
  return {
    id: "c1",
    tenantId: "t1",
    programId: "p1",
    checkpointType: "certification",
    checkpointStatus: "ready",
    sourceReference: {},
    summaryPayload: {},
    updatedAt: "2026-01-01",
    ...partial,
  };
}

describe("document-operations-adoption-engine", () => {
  describe("computeOperationalAdoptionState", () => {
    it("computes progress", () => {
      const milestones = [makeMilestone({ status: "completed" }), makeMilestone({ id: "m2", status: "pending" })];
      const checkpoints = [makeCheckpoint({ checkpointStatus: "ready" })];
      const out = computeOperationalAdoptionState(milestones, checkpoints);
      expect(out.completedCount).toBe(2);
      expect(out.totalCount).toBe(3);
      expect(out.progressPercent).toBeGreaterThanOrEqual(66);
      expect(out.progressPercent).toBeLessThanOrEqual(67);
    });
  });

  describe("detectAdoptionBlockers", () => {
    it("detects blocked milestones", () => {
      const milestones = [makeMilestone({ status: "blocked" })];
      const out = detectAdoptionBlockers(milestones, [], {});
      expect(out.length).toBeGreaterThan(0);
    });
  });

  describe("resolveRecommendedNextAdoptionSteps", () => {
    it("returns next pending milestone", () => {
      const milestones = [makeMilestone({ status: "pending" })];
      const out = resolveRecommendedNextAdoptionSteps(milestones, []);
      expect(out[0]).toContain("M1");
    });
  });

  describe("computeAdoptionBadge", () => {
    it("returns blocked when blockers exist", () => {
      const state = { completedCount: 0, totalCount: 1, blockedCount: 1, progressPercent: 0 };
      expect(computeAdoptionBadge(state, [{ type: "x", message: "y" }])).toBe("blocked");
    });
    it("returns completed when all done", () => {
      const state = { completedCount: 1, totalCount: 1, blockedCount: 0, progressPercent: 100 };
      expect(computeAdoptionBadge(state, [])).toBe("completed");
    });
  });
});

describe("document-operations-adoption-explain", () => {
  it("builds reasoning summary", () => {
    const state = { completedCount: 1, totalCount: 2, blockedCount: 0, progressPercent: 50 };
    const out = buildAdoptionReasoningSummary(state, []);
    expect(out[0]).toContain("50");
  });

  it("summarizes checkpoint drivers", () => {
    const checkpoints = [{ checkpointType: "x", checkpointStatus: "ready" }];
    const out = summarizeCheckpointDrivers(checkpoints);
    expect(out[0]).toContain("x");
  });

  it("formats adoption narrative", () => {
    const state = { completedCount: 1, totalCount: 2, blockedCount: 0, progressPercent: 50 };
    const out = formatAdoptionNarrative(state, ["step1"]);
    expect(out.length).toBeGreaterThan(0);
  });
});

describe("document-operations-adoption-view-model", () => {
  it("maps to program card", () => {
    const program = makeProgram();
    const state = { completedCount: 1, totalCount: 2, blockedCount: 0, progressPercent: 50 };
    const out = mapToProgramCard(program, state, []);
    expect(out.programCode).toBe("PROG-1");
  });

  it("maps to milestone timeline", () => {
    const milestones = [makeMilestone()];
    const out = mapToMilestoneTimeline(milestones);
    expect(out.milestones).toHaveLength(1);
  });

  it("maps to checkpoint summary", () => {
    const checkpoints = [makeCheckpoint()];
    const out = mapToCheckpointSummary(checkpoints);
    expect(out.checkpoints).toHaveLength(1);
  });
});

describe("regression: adoption does not misrepresent unconfigured as complete", () => {
  it("missing checkpoint is not ready", () => {
    const milestones: OperationAdoptionMilestone[] = [];
    const checkpoints = [makeCheckpoint({ checkpointStatus: "missing" })];
    const state = computeOperationalAdoptionState(milestones, checkpoints);
    expect(state.completedCount).toBe(0);
  });
});
