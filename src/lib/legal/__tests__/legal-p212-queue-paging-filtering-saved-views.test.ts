/**
 * P2.12: Queue Paging, Advanced Filtering & Saved Views
 */

import { describe, expect, it } from "vitest";
import {
  applyLegalWorkQueueFilter,
  sanitizeSavedViewConfig,
  sortLegalWorkQueue,
  type LegalWorkQueueItem,
  type LegalWorkQueueFilter,
} from "../governance-work-queue";

function row(id: string, patch?: Partial<LegalWorkQueueItem>): LegalWorkQueueItem {
  return {
    resolutionId: id,
    caseType: "snapshot_review",
    caseId: `case-${id}`,
    resolutionStatus: "open",
    updatedAt: "2025-01-01T00:00:00Z",
    queuePriorityScore: 100,
    queuePriorityBand: "normal",
    slaStatus: "on_track",
    targetResolutionAt: null,
    overdueSince: null,
    governanceEscalatedAt: null,
    autoClosureEligible: false,
    slaIsVirtual: false,
    reviewStatus: "open",
    exceptionState: "none",
    assigneeUserId: null,
    assigneeName: null,
    assigneeTeamKey: null,
    assignedBy: null,
    assignedAt: null,
    assignmentNote: null,
    ownershipState: "unassigned",
    ...patch,
  };
}

describe("P2.12 advanced filter combinations", () => {
  const now = new Date("2025-01-10T00:00:00Z");
  const items: LegalWorkQueueItem[] = [
    row("1", { reviewStatus: "escalated", exceptionState: "open", autoClosureEligible: false }),
    row("2", { reviewStatus: "confirmed", exceptionState: "exception_granted", autoClosureEligible: true }),
    row("3", { reviewStatus: "reviewed", exceptionState: "rejected", autoClosureEligible: false }),
  ];

  it("filters by reviewStatuses + autoClosureState", () => {
    const f: LegalWorkQueueFilter = {
      reviewStatuses: ["confirmed"],
      autoClosureState: "eligible",
    };
    const out = applyLegalWorkQueueFilter(items, f, now);
    expect(out).toHaveLength(1);
    expect(out[0]?.resolutionId).toBe("2");
  });

  it("filters by exceptionStates", () => {
    const out = applyLegalWorkQueueFilter(items, { exceptionStates: ["rejected"] }, now);
    expect(out).toHaveLength(1);
    expect(out[0]?.resolutionId).toBe("3");
  });

  it("filters by ownershipStates + assignedUserId", () => {
    const owned: LegalWorkQueueItem[] = [
      row("a", { assigneeUserId: "u1", ownershipState: "assigned_to_me" }),
      row("b", { assigneeUserId: "u2", ownershipState: "assigned_to_others" }),
      row("c", { assigneeUserId: null, ownershipState: "unassigned" }),
    ];
    const out = applyLegalWorkQueueFilter(
      owned,
      { ownershipStates: ["assigned_to_others"], assignedUserId: "u2" },
      now
    );
    expect(out).toHaveLength(1);
    expect(out[0]?.resolutionId).toBe("b");
  });
});

describe("P2.12 stable sorting tie-breaker", () => {
  it("keeps deterministic order via resolutionId", () => {
    const items: LegalWorkQueueItem[] = [
      row("b", { queuePriorityScore: 500, updatedAt: "2025-01-01T00:00:00Z" }),
      row("a", { queuePriorityScore: 500, updatedAt: "2025-01-01T00:00:00Z" }),
    ];
    const out = sortLegalWorkQueue(items, "priority_desc");
    expect(out[0]?.resolutionId).toBe("a");
    expect(out[1]?.resolutionId).toBe("b");
  });
});

describe("P2.12 saved view config sanitization", () => {
  it("normalizes name/pageSize/visibility", () => {
    const cfg = sanitizeSavedViewConfig({
      name: "   My very long view name   ",
      visibility: "personal",
      filter: { dueBucket: "any", caseIdContains: "x".repeat(300) },
      sort: "priority_desc",
      pageSize: 500,
      columnOrder: ["a", "b", "c"],
      hiddenColumns: ["x"],
    });
    expect(cfg.name).toBe("My very long view name");
    expect(cfg.pageSize).toBe(100);
    expect(cfg.filter.caseIdContains?.length).toBe(120);
  });
});

