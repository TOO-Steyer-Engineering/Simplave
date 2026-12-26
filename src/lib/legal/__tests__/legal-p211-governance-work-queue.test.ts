/**
 * P2.11: Governance Reporting, Work Queues & Capacity Visibility
 * Spec: p2_11_governance_reporting_work_queues_capacity_visibility
 */

import { describe, it, expect } from "vitest";
import {
  computeQueuePriorityScore,
  deriveVirtualSlaStatus,
  applyLegalWorkQueueFilter,
  sortLegalWorkQueue,
  RECENTLY_RESOLVED_WINDOW_DAYS,
  type LegalWorkQueueItem,
  type LegalWorkQueueFilter,
} from "../governance-work-queue";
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

describe("P2.11 deriveVirtualSlaStatus", () => {
  it("returns on_track when far from due", () => {
    const now = new Date("2025-06-15T12:00:00Z");
    const createdAt = "2025-06-10T12:00:00Z";
    const { slaStatus } = deriveVirtualSlaStatus(createdAt, now);
    expect(slaStatus).toBe("on_track");
  });

  it("returns overdue after resolution window", () => {
    const now = new Date("2025-07-01T12:00:00Z");
    const createdAt = "2025-06-01T12:00:00Z";
    const { slaStatus } = deriveVirtualSlaStatus(createdAt, now);
    expect(slaStatus).toBe("overdue");
  });
});

describe("P2.11 computeQueuePriorityScore", () => {
  it("ranks escalated above non-escalated overdue", () => {
    const a = computeQueuePriorityScore({
      slaStatus: "overdue",
      resolutionStatus: "open",
      governanceEscalatedAt: null,
    });
    const b = computeQueuePriorityScore({
      slaStatus: "governance_escalated",
      resolutionStatus: "open",
      governanceEscalatedAt: "2025-01-01T00:00:00Z",
    });
    expect(b.score).toBeGreaterThan(a.score);
    expect(b.band).toBe("critical");
  });

  it("ranks overdue above approaching_due", () => {
    const a = computeQueuePriorityScore({
      slaStatus: "approaching_due",
      resolutionStatus: "open",
      governanceEscalatedAt: null,
    });
    const b = computeQueuePriorityScore({
      slaStatus: "overdue",
      resolutionStatus: "open",
      governanceEscalatedAt: null,
    });
    expect(b.score).toBeGreaterThan(a.score);
  });
});

describe("P2.11 applyLegalWorkQueueFilter", () => {
  const now = new Date("2025-06-20T12:00:00Z");
  const items: LegalWorkQueueItem[] = [
    makeItem({
      resolutionId: "r1",
      caseId: "abc-review",
      slaStatus: "overdue",
      targetResolutionAt: "2025-06-01T00:00:00Z",
    }),
    makeItem({
      resolutionId: "r2",
      caseId: "xyz-review",
      slaStatus: "approaching_due",
      targetResolutionAt: "2025-06-21T00:00:00Z",
    }),
  ];

  it("filters by caseIdContains case-insensitively", () => {
    const f: LegalWorkQueueFilter = { caseIdContains: "ABC" };
    const out = applyLegalWorkQueueFilter(items, f, now);
    expect(out).toHaveLength(1);
    expect(out[0]?.resolutionId).toBe("r1");
  });

  it("filters due_soon bucket", () => {
    const f: LegalWorkQueueFilter = { dueBucket: "due_soon" };
    const out = applyLegalWorkQueueFilter(items, f, now);
    expect(out.some((i) => i.resolutionId === "r2")).toBe(true);
  });
});

describe("P2.11 sortLegalWorkQueue", () => {
  it("sorts by priority_desc", () => {
    const items: LegalWorkQueueItem[] = [
      makeItem({ resolutionId: "low", queuePriorityScore: 100 }),
      makeItem({ resolutionId: "high", queuePriorityScore: 9000 }),
    ];
    const sorted = sortLegalWorkQueue(items, "priority_desc");
    expect(sorted[0]?.resolutionId).toBe("high");
  });

  it("sorts by updated_desc", () => {
    const items: LegalWorkQueueItem[] = [
      makeItem({ resolutionId: "old", updatedAt: "2025-01-01T00:00:00Z" }),
      makeItem({ resolutionId: "new", updatedAt: "2025-06-01T00:00:00Z" }),
    ];
    const sorted = sortLegalWorkQueue(items, "updated_desc");
    expect(sorted[0]?.resolutionId).toBe("new");
  });
});

describe("P2.11 RECENTLY_RESOLVED_WINDOW_DAYS", () => {
  it("is 7 days", () => {
    expect(RECENTLY_RESOLVED_WINDOW_DAYS).toBe(7);
  });
});
