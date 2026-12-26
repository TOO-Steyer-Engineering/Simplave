import { describe, it, expect } from "vitest";
import {
  buildOperationsQueue,
  applySavedViewFilters,
  applyTriagePreset,
  sortQueueItems,
  groupQueueByAttentionBucket,
} from "../document-operations-queue-builder";
import {
  buildCapacitySnapshot,
  computeCapacityPressure,
  summarizeCapacitySignals,
  rankOwnershipGaps,
} from "../document-operations-capacity";
import type {
  QueueItem,
  OperationSavedView,
  OperationTriagePreset,
  CapacitySnapshot,
} from "../document-operations-queue-types";

function makeQueueItem(partial: Partial<QueueItem> = {}): QueueItem {
  return {
    id: "q1",
    documentType: "invoice",
    documentId: "inv-1",
    workItemKey: null,
    severity: "medium",
    slaState: "ok",
    hasOpenEscalation: false,
    hasPendingApproval: false,
    ownershipState: "assigned",
    createdAt: "2026-01-01T10:00:00Z",
    ...partial,
  };
}

function makeSavedView(filters: Record<string, unknown> = {}): OperationSavedView {
  return {
    id: "v1",
    tenantId: "t1",
    scope: "user",
    name: "Test View",
    code: null,
    visibility: "private",
    filters,
    sortConfig: {},
    pinConfig: {},
    isDefault: false,
    createdBy: null,
    updatedAt: "2026-01-01T00:00:00Z",
  };
}

function makeTriagePreset(filters: Record<string, unknown> = {}, sortConfig: Record<string, unknown> = {}): OperationTriagePreset {
  return {
    id: "p1",
    tenantId: "t1",
    name: "Test Preset",
    presetType: "sla",
    filters,
    sortConfig,
    status: "active",
    systemPreset: false,
  };
}

describe("document-operations-queue-builder", () => {
  describe("applySavedViewFilters", () => {
    it("filters by severity", () => {
      const items = [
        makeQueueItem({ id: "a", severity: "critical" }),
        makeQueueItem({ id: "b", severity: "low" }),
        makeQueueItem({ id: "c", severity: "critical" }),
      ];
      const view = makeSavedView({ severity: "critical" });
      const out = applySavedViewFilters(items, view);
      expect(out).toHaveLength(2);
      expect(out.every((i) => i.severity === "critical")).toBe(true);
    });

    it("filters by slaState", () => {
      const items = [
        makeQueueItem({ id: "a", slaState: "breach" }),
        makeQueueItem({ id: "b", slaState: "ok" }),
      ];
      const view = makeSavedView({ slaState: "breach" });
      const out = applySavedViewFilters(items, view);
      expect(out).toHaveLength(1);
      expect(out[0]!.slaState).toBe("breach");
    });

    it("filters by documentType", () => {
      const items = [
        makeQueueItem({ id: "a", documentType: "invoice" }),
        makeQueueItem({ id: "b", documentType: "order" }),
      ];
      const view = makeSavedView({ documentType: "invoice" });
      const out = applySavedViewFilters(items, view);
      expect(out).toHaveLength(1);
      expect(out[0]!.documentType).toBe("invoice");
    });
  });

  describe("applyTriagePreset", () => {
    it("sorts breached first when breachedFirst filter", () => {
      const items = [
        makeQueueItem({ id: "a", slaState: "ok" }),
        makeQueueItem({ id: "b", slaState: "breach" }),
      ];
      const preset = makeTriagePreset({ breachedFirst: true });
      const out = applyTriagePreset(items, preset);
      expect(out[0]!.slaState).toBe("breach");
    });

    it("sorts approval blocked first when approvalBlockedFirst filter", () => {
      const items = [
        makeQueueItem({ id: "a", hasPendingApproval: false }),
        makeQueueItem({ id: "b", hasPendingApproval: true }),
      ];
      const preset = makeTriagePreset({ approvalBlockedFirst: true });
      const out = applyTriagePreset(items, preset);
      expect(out[0]!.hasPendingApproval).toBe(true);
    });
  });

  describe("sortQueueItems", () => {
    it("sorts by severity asc", () => {
      const items = [
        makeQueueItem({ id: "a", severity: "low" }),
        makeQueueItem({ id: "b", severity: "critical" }),
      ];
      const out = sortQueueItems(items, { sortBy: "severity", order: "asc" });
      expect(out[0]!.severity).toBe("critical");
    });

    it("sorts by slaState", () => {
      const items = [
        makeQueueItem({ id: "a", slaState: "ok" }),
        makeQueueItem({ id: "b", slaState: "breach" }),
      ];
      const out = sortQueueItems(items, { sortBy: "slaState", order: "desc" });
      expect(out[0]!.slaState).toBe("breach");
    });
  });

  describe("groupQueueByAttentionBucket", () => {
    it("groups items into correct buckets", () => {
      const items = [
        makeQueueItem({ id: "a", slaState: "breach" }),
        makeQueueItem({ id: "b", hasPendingApproval: true, slaState: "ok" }),
        makeQueueItem({ id: "c", hasOpenEscalation: true, slaState: "ok", hasPendingApproval: false }),
        makeQueueItem({ id: "d", ownershipState: "unassigned", slaState: "ok", hasOpenEscalation: false }),
        makeQueueItem({ id: "e", slaState: "ok", hasPendingApproval: false, hasOpenEscalation: false, ownershipState: "assigned" }),
      ];
      const map = groupQueueByAttentionBucket(items);
      expect(map.get("breached")).toHaveLength(1);
      expect(map.get("approval_blocked")).toHaveLength(1);
      expect(map.get("escalated")).toHaveLength(1);
      expect(map.get("unassigned")).toHaveLength(1);
      expect(map.get("normal")).toHaveLength(1);
    });
  });

  describe("buildOperationsQueue", () => {
    it("applies saved view and triage preset", () => {
      const items = [
        makeQueueItem({ id: "a", severity: "critical", slaState: "breach" }),
        makeQueueItem({ id: "b", severity: "low", slaState: "ok" }),
      ];
      const view = makeSavedView({ severity: "critical" });
      const preset = makeTriagePreset({ breachedFirst: true }, { sortBy: "severity", order: "desc" });
      const out = buildOperationsQueue(items, view, preset);
      expect(out).toHaveLength(1);
      expect(out[0]!.severity).toBe("critical");
    });
  });
});

describe("document-operations-capacity", () => {
  describe("buildCapacitySnapshot", () => {
    it("produces snapshot with correct metrics", () => {
      const items = [
        makeQueueItem({ slaState: "breach" }),
        makeQueueItem({ slaState: "breach" }),
        makeQueueItem({ hasOpenEscalation: true }),
      ];
      const snap = buildCapacitySnapshot("user", "u1", items, "2026-01-01");
      expect(snap.scope).toBe("user");
      expect(snap.referenceId).toBe("u1");
      expect(snap.metrics.openCount).toBe(3);
      expect(snap.metrics.breachedCount).toBe(2);
      expect(snap.metrics.escalatedCount).toBe(1);
    });
  });

  describe("computeCapacityPressure", () => {
    it("returns critical when breached > 5", () => {
      const metrics = { openCount: 10, breachedCount: 6, escalatedCount: 0, approvalBacklog: 0, urgencyScore: 60 };
      expect(computeCapacityPressure(metrics)).toBe("critical");
    });

    it("returns high when breached > 0", () => {
      const metrics = { openCount: 5, breachedCount: 1, escalatedCount: 0, approvalBacklog: 0, urgencyScore: 10 };
      expect(computeCapacityPressure(metrics)).toBe("high");
    });

    it("returns low when workload is minimal", () => {
      const metrics = { openCount: 5, breachedCount: 0, escalatedCount: 0, approvalBacklog: 0, urgencyScore: 0 };
      expect(computeCapacityPressure(metrics)).toBe("low");
    });
  });

  describe("summarizeCapacitySignals", () => {
    it("aggregates snapshots correctly", () => {
      const snapshots: CapacitySnapshot[] = [
        {
          scope: "user",
          referenceId: "u1",
          snapshotDate: "2026-01-01",
          metrics: { openCount: 10, breachedCount: 2, escalatedCount: 1, approvalBacklog: 0, urgencyScore: 25 },
          generatedAt: "2026-01-01T00:00:00Z",
        },
        {
          scope: "user",
          referenceId: "u2",
          snapshotDate: "2026-01-01",
          metrics: { openCount: 5, breachedCount: 0, escalatedCount: 0, approvalBacklog: 0, urgencyScore: 0 },
          generatedAt: "2026-01-01T00:00:00Z",
        },
      ];
      const summary = summarizeCapacitySignals(snapshots);
      expect(summary.totalOpen).toBe(15);
      expect(summary.totalBreached).toBe(2);
      expect(summary.pressure).toBe("high");
    });
  });

  describe("rankOwnershipGaps", () => {
    it("returns only unassigned items sorted by severity", () => {
      const items = [
        makeQueueItem({ id: "a", ownershipState: "assigned" }),
        makeQueueItem({ id: "b", ownershipState: "unassigned", severity: "low" }),
        makeQueueItem({ id: "c", ownershipState: "unassigned", severity: "critical" }),
      ];
      const out = rankOwnershipGaps(items);
      expect(out).toHaveLength(2);
      expect(out[0]!.severity).toBe("critical");
    });
  });
});
