import { describe, it, expect } from "vitest";
import { aggregateOperationalMetrics, buildEmptyMetrics, generateAnalyticsSnapshot, computeMetricDelta, getTopBottlenecks } from "../document-analytics-aggregator";
import { canTransitionReviewSession, summarizeReviewSession, groupFindingsByCategory, getOverdueActions } from "../document-review-workflow";
import { mapSnapshotToViewModel, mapReviewSessionToViewModel, mapReviewDetailToViewModel } from "../document-analytics-view-model";
import type { AnalyticsSnapshot, ReviewSession, ReviewFinding, ReviewAction, OperationalMetricPayload } from "../document-analytics-types";

function makeMetrics(partial: Partial<OperationalMetricPayload> = {}): OperationalMetricPayload {
  return { ...buildEmptyMetrics(), ...partial };
}

function makeSnapshot(partial: Partial<AnalyticsSnapshot> = {}): AnalyticsSnapshot {
  return {
    id: "s1", tenantId: "t1", periodType: "weekly", periodStart: "2026-01-01T00:00:00Z",
    periodEnd: "2026-01-07T23:59:59Z", status: "generated", metrics: makeMetrics(),
    generatedBy: "u1", generatedAt: "2026-01-08T10:00:00Z", ...partial,
  };
}

function makeSession(partial: Partial<ReviewSession> = {}): ReviewSession {
  return {
    id: "rs1", tenantId: "t1", title: "Week 1 Review", periodType: "weekly",
    periodStart: "2026-01-01T00:00:00Z", periodEnd: "2026-01-07T23:59:59Z",
    snapshotIds: ["s1"], status: "open", summary: null, participants: ["Alice"],
    createdBy: "u1", createdAt: "2026-01-08T10:00:00Z", closedAt: null, ...partial,
  };
}

function makeFinding(partial: Partial<ReviewFinding> = {}): ReviewFinding {
  return {
    id: "f1", sessionId: "rs1", severity: "high", category: "breach",
    description: "3 SLA breaches", linkedDocumentId: null, linkedDocumentType: null, ...partial,
  };
}

function makeAction(partial: Partial<ReviewAction> = {}): ReviewAction {
  return {
    id: "a1", sessionId: "rs1", findingId: "f1", title: "Fix SLA process",
    description: null, owner: "Bob", dueDate: "2026-01-15", status: "open",
    completedAt: null, ...partial,
  };
}

describe("aggregateOperationalMetrics", () => {
  it("aggregates all fields", () => {
    const m = aggregateOperationalMetrics(10, 5, 120, 2, 1, 3, 4, 6, 8, 20, 2, 3, 2);
    expect(m.openedCount).toBe(10);
    expect(m.closedCount).toBe(5);
    expect(m.breachedCount).toBe(1);
  });
});

describe("buildEmptyMetrics", () => {
  it("returns zeroes", () => {
    const m = buildEmptyMetrics();
    expect(m.openedCount).toBe(0);
    expect(m.escalatedCount).toBe(0);
  });
});

describe("generateAnalyticsSnapshot", () => {
  it("generates a snapshot", () => {
    const ctx = { tenantId: "t1", periodType: "weekly" as const, periodStart: "2026-01-01T00:00:00Z", periodEnd: "2026-01-07T23:59:59Z" };
    const snap = generateAnalyticsSnapshot(ctx, makeMetrics({ openedCount: 10 }), "u1");
    expect(snap.metrics.openedCount).toBe(10);
    expect(snap.status).toBe("generated");
  });
});

describe("computeMetricDelta", () => {
  it("computes deltas between two snapshots", () => {
    const current = makeMetrics({ openedCount: 15, breachedCount: 3 });
    const previous = makeMetrics({ openedCount: 10, breachedCount: 1 });
    const deltas = computeMetricDelta(current, previous);
    expect(deltas.openedCount.delta).toBe(5);
    expect(deltas.openedCount.deltaPercent).toBe(50);
    expect(deltas.breachedCount.delta).toBe(2);
  });
  it("handles null previous", () => {
    const current = makeMetrics({ openedCount: 10 });
    const deltas = computeMetricDelta(current, null);
    expect(deltas.openedCount.delta).toBe(10);
  });
});

describe("getTopBottlenecks", () => {
  it("identifies bottlenecks by severity", () => {
    const m = makeMetrics({ breachedCount: 2, escalatedCount: 1, unassignedCount: 3 });
    const bottlenecks = getTopBottlenecks(m);
    expect(bottlenecks.length).toBeGreaterThanOrEqual(3);
    expect(bottlenecks[0].severity).toBe("critical");
  });
  it("returns empty for healthy metrics", () => {
    expect(getTopBottlenecks(buildEmptyMetrics())).toHaveLength(0);
  });
});

describe("canTransitionReviewSession", () => {
  it("allows open -> in_review", () => expect(canTransitionReviewSession("open", "in_review")).toBe(true));
  it("allows open -> closed", () => expect(canTransitionReviewSession("open", "closed")).toBe(true));
  it("blocks closed -> open", () => expect(canTransitionReviewSession("closed", "open")).toBe(false));
});

describe("summarizeReviewSession", () => {
  it("summarizes findings and actions", () => {
    const s = summarizeReviewSession(makeSession(), [makeFinding()], [makeAction()]);
    expect(s.findingCount).toBe(1);
    expect(s.criticalFindings).toBe(1);
    expect(s.openActions).toBe(1);
    expect(s.overallHealth).toBe("critical");
  });
  it("returns good health for empty", () => {
    const s = summarizeReviewSession(makeSession(), [], []);
    expect(s.overallHealth).toBe("good");
  });
});

describe("groupFindingsByCategory", () => {
  it("groups findings", () => {
    const findings = [makeFinding({ category: "breach" }), makeFinding({ id: "f2", category: "breach" }), makeFinding({ id: "f3", category: "aging" })];
    const groups = groupFindingsByCategory(findings);
    expect(groups.breach).toHaveLength(2);
    expect(groups.aging).toHaveLength(1);
  });
});

describe("getOverdueActions", () => {
  it("returns overdue actions", () => {
    const actions = [makeAction({ dueDate: "2020-01-01" }), makeAction({ id: "a2", dueDate: "2099-01-01" })];
    expect(getOverdueActions(actions)).toHaveLength(1);
  });
  it("excludes completed", () => {
    const actions = [makeAction({ dueDate: "2020-01-01", status: "completed" })];
    expect(getOverdueActions(actions)).toHaveLength(0);
  });
});

describe("mapSnapshotToViewModel", () => {
  it("maps with deltas", () => {
    const current = makeSnapshot({ metrics: makeMetrics({ openedCount: 15 }) });
    const previous = makeSnapshot({ id: "s0", metrics: makeMetrics({ openedCount: 10 }) });
    const vm = mapSnapshotToViewModel(current, previous);
    expect(vm.deltas).not.toBeNull();
    expect(vm.deltas!.openedCount.delta).toBe(5);
  });
  it("maps without deltas", () => {
    const vm = mapSnapshotToViewModel(makeSnapshot(), null);
    expect(vm.deltas).toBeNull();
  });
});

describe("mapReviewSessionToViewModel", () => {
  it("maps correctly", () => {
    const vm = mapReviewSessionToViewModel(makeSession(), [makeFinding()], [makeAction()]);
    expect(vm.findingCount).toBe(1);
    expect(vm.overallHealth).toBe("critical");
  });
});

describe("mapReviewDetailToViewModel", () => {
  it("maps findings and actions", () => {
    const vm = mapReviewDetailToViewModel(makeSession(), [makeFinding()], [makeAction({ dueDate: "2020-01-01" })]);
    expect(vm.findings).toHaveLength(1);
    expect(vm.actions).toHaveLength(1);
    expect(vm.actions[0].isOverdue).toBe(true);
  });
});

describe("integration: snapshot generation -> review -> improvement", () => {
  it("flows through the full cycle", () => {
    const ctx = { tenantId: "t1", periodType: "weekly" as const, periodStart: "2026-01-01T00:00:00Z", periodEnd: "2026-01-07T23:59:59Z" };
    const metrics = makeMetrics({ openedCount: 20, breachedCount: 3, escalatedCount: 2 });
    const snap = generateAnalyticsSnapshot(ctx, metrics, "u1");
    expect(snap.metrics.openedCount).toBe(20);

    const bottlenecks = getTopBottlenecks(metrics);
    expect(bottlenecks.length).toBeGreaterThan(0);
    expect(bottlenecks[0].metric).toBe("breachedCount");

    const session = makeSession();
    const findings = [makeFinding({ description: "3 SLA breaches detected" })];
    const actions = [makeAction({ title: "Improve SLA monitoring" })];
    const summary = summarizeReviewSession(session, findings, actions);
    expect(summary.overallHealth).toBe("critical");
    expect(summary.openActions).toBe(1);
  });
});
