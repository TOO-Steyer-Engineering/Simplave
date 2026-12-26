import { describe, it, expect } from "vitest";
import {
  evaluateRetentionPolicies,
  computeLifecycleEligibility,
  canArchiveOperationalRecord,
  canRestoreOperationalRecord,
  computeLifecycleStateSummary,
  computeLifecycleBadge,
  buildArchiveSummary,
} from "../document-operations-lifecycle-engine";
import { mapLifecycleRecordToCard, mapToArchiveSlice, mapLifecycleRecordToArchiveRow } from "../document-operations-lifecycle-view-model";
import type { OperationRetentionPolicy, OperationLifecycleRecord, LifecycleEligibilityContext } from "../document-operations-lifecycle-types";

function makePolicy(partial: Partial<OperationRetentionPolicy> = {}): OperationRetentionPolicy {
  return {
    id: "p1",
    tenantId: "t1",
    code: "pol-1",
    name: "Policy 1",
    status: "active",
    targetScope: "document",
    filters: {},
    retentionDays: 365,
    archiveAfterDays: 30,
    restoreWindowDays: 14,
    archiveSummaryMode: "preserve",
    createdBy: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

function makeRecord(partial: Partial<OperationLifecycleRecord> = {}): OperationLifecycleRecord {
  return {
    id: "r1",
    tenantId: "t1",
    documentId: "doc-1",
    operationId: null,
    caseGroupId: null,
    lifecycleState: "archived",
    retentionPolicyId: "p1",
    archivedAt: "2026-01-15",
    restoreUntil: "2026-01-29",
    summaryPayload: {},
    changedBy: null,
    changedAt: "2026-01-15",
    ...partial,
  };
}

describe("document-operations-lifecycle-engine", () => {
  describe("evaluateRetentionPolicies", () => {
    it("returns match results for policies", () => {
      const policies = [makePolicy()];
      const ctx: LifecycleEligibilityContext = { documentId: "doc-1" };
      const out = evaluateRetentionPolicies(policies, ctx);
      expect(out).toHaveLength(1);
      expect(out[0]!.matches).toBe(true);
    });
  });

  describe("computeLifecycleEligibility", () => {
    it("returns eligible when no blockers", () => {
      const policies = [makePolicy()];
      const ctx: LifecycleEligibilityContext = { documentId: "doc-1" };
      const out = computeLifecycleEligibility(ctx, policies);
      expect(out.eligible).toBe(true);
      expect(out.blockers).toHaveLength(0);
    });

    it("returns not eligible when has blockers", () => {
      const policies = [makePolicy()];
      const ctx: LifecycleEligibilityContext = { documentId: "doc-1", hasUnresolvedBlockers: true };
      const out = computeLifecycleEligibility(ctx, policies);
      expect(out.eligible).toBe(false);
      expect(out.blockers).toContain("unresolved_blockers");
    });
  });

  describe("canArchiveOperationalRecord", () => {
    it("returns true when eligible", () => {
      const ctx: LifecycleEligibilityContext = { documentId: "doc-1" };
      expect(canArchiveOperationalRecord(ctx, [makePolicy()])).toBe(true);
    });
  });

  describe("canRestoreOperationalRecord", () => {
    it("returns canRestore true when inside restore window", () => {
      const record = makeRecord({ restoreUntil: "2027-01-01" });
      const out = canRestoreOperationalRecord(record, "2026-06-01");
      expect(out.canRestore).toBe(true);
    });

    it("returns canRestore false when restore window expired", () => {
      const record = makeRecord({ restoreUntil: "2026-01-01" });
      const out = canRestoreOperationalRecord(record, "2026-06-01");
      expect(out.canRestore).toBe(false);
    });
  });

  describe("computeLifecycleStateSummary", () => {
    it("summarizes by state", () => {
      const records = [makeRecord(), makeRecord({ id: "r2", lifecycleState: "active" })];
      const out = computeLifecycleStateSummary(records);
      expect(out.total).toBe(2);
      expect(out.byState.archived).toBe(1);
      expect(out.byState.active).toBe(1);
    });
  });

  describe("computeLifecycleBadge", () => {
    it("returns lifecycle state as badge", () => {
      expect(computeLifecycleBadge(makeRecord())).toBe("archived");
    });
  });

  describe("buildArchiveSummary", () => {
    it("builds summary from record", () => {
      const record = makeRecord();
      const out = buildArchiveSummary(record);
      expect(out.entityRef).toBe("doc-1");
      expect(out.entityType).toBe("document");
    });
  });
});

describe("document-operations-lifecycle-view-model", () => {
  it("maps record to card", () => {
    const record = makeRecord();
    const policy = makePolicy();
    const out = mapLifecycleRecordToCard(record, policy, true);
    expect(out.entityRef).toBe("doc-1");
    expect(out.canRestore).toBe(true);
  });

  it("maps to archive slice", () => {
    const out = mapToArchiveSlice("archived", 5);
    expect(out.state).toBe("archived");
    expect(out.count).toBe(5);
  });

  it("maps record to archive row", () => {
    const record = makeRecord();
    const out = mapLifecycleRecordToArchiveRow(record);
    expect(out.recordId).toBe("r1");
    expect(out.entityRef).toBe("doc-1");
  });
});
