import { describe, it, expect } from "vitest";
import {
  validateOperationChangePackage,
  summarizeOperationChangePackage,
  computeRolloutReadiness,
  canActivateChangePackage,
  summarizeRollbackReferences,
  computeChangeBadge,
} from "../document-operations-change-engine";
import {
  mapToReleaseCard,
  mapPackageItemToListRow,
  mapToRolloutTimeline,
  mapToAdminSummaryPanel,
} from "../document-operations-change-view-model";
import { mapChangeEventToTimelineEntry } from "../document-operations-change-timeline";
import type {
  OperationChangePackage,
  OperationChangePackageItem,
} from "../document-operations-change-types";

function makePackage(partial: Partial<OperationChangePackage> = {}): OperationChangePackage {
  return {
    id: "p1",
    tenantId: "t1",
    packageCode: "PKG-001",
    title: "Test Package",
    status: "draft",
    releaseNotes: {},
    activationWindow: {},
    rollbackReference: {},
    createdBy: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

function makeItem(partial: Partial<OperationChangePackageItem> = {}): OperationChangePackageItem {
  return {
    id: "i1",
    tenantId: "t1",
    packageId: "p1",
    itemOrder: 1,
    itemDomain: "rules_console",
    itemReferenceId: null,
    intendedChangeType: "update",
    payload: {},
    validationStatus: "pending",
    createdAt: "2026-01-01",
    ...partial,
  };
}

describe("document-operations-change-engine", () => {
  describe("validateOperationChangePackage", () => {
    it("validates package with code, title, and items", () => {
      const pkg = makePackage();
      const items = [makeItem()];
      const out = validateOperationChangePackage(pkg, items);
      expect(out.valid).toBe(true);
      expect(out.errors).toHaveLength(0);
    });

    it("rejects empty package code", () => {
      const pkg = makePackage({ packageCode: "" });
      const items = [makeItem()];
      const out = validateOperationChangePackage(pkg, items);
      expect(out.valid).toBe(false);
      expect(out.errors).toContain("package_code_required");
    });

    it("rejects empty items", () => {
      const pkg = makePackage();
      const out = validateOperationChangePackage(pkg, []);
      expect(out.valid).toBe(false);
      expect(out.errors).toContain("at_least_one_item_required");
    });
  });

  describe("summarizeOperationChangePackage", () => {
    it("summarizes affected domains from items", () => {
      const items = [
        makeItem({ itemDomain: "rules_console" }),
        makeItem({ id: "i2", itemDomain: "playbook_authoring" }),
      ];
      const out = summarizeOperationChangePackage(items, {});
      expect(out.affectedDomains).toContain("rules_console");
      expect(out.affectedDomains).toContain("playbook_authoring");
    });

    it("uses subsystem summaries when provided", () => {
      const items = [makeItem({ itemDomain: "rules_console" })];
      const out = summarizeOperationChangePackage(items, {
        rulesCount: 5,
        playbooksCount: 2,
      });
      expect(out.affectedRulesCount).toBe(5);
      expect(out.affectedPlaybooksCount).toBe(2);
    });
  });

  describe("computeRolloutReadiness", () => {
    it("ready when approved and valid", () => {
      const pkg = makePackage({ status: "approved" });
      const items = [makeItem()];
      const validation = { valid: true, errors: [] };
      const out = computeRolloutReadiness(pkg, items, validation);
      expect(out.ready).toBe(true);
      expect(out.blockers).toHaveLength(0);
    });

    it("not ready when draft", () => {
      const pkg = makePackage({ status: "draft" });
      const items = [makeItem()];
      const validation = { valid: true, errors: [] };
      const out = computeRolloutReadiness(pkg, items, validation);
      expect(out.ready).toBe(false);
      expect(out.blockers).toContain("package_must_be_approved_or_scheduled");
    });

    it("adds warnings for invalid items", () => {
      const pkg = makePackage({ status: "approved" });
      const items = [makeItem({ validationStatus: "failed" })];
      const validation = { valid: true, errors: [] };
      const out = computeRolloutReadiness(pkg, items, validation);
      expect(out.warnings.length).toBeGreaterThan(0);
    });
  });

  describe("canActivateChangePackage", () => {
    it("allows activation when scheduled and ready", () => {
      const pkg = makePackage({ status: "scheduled" });
      const readiness = { ready: true, blockers: [], warnings: [] };
      expect(canActivateChangePackage(pkg, readiness)).toBe(true);
    });

    it("denies activation when not ready", () => {
      const pkg = makePackage({ status: "scheduled" });
      const readiness = { ready: false, blockers: ["x"], warnings: [] };
      expect(canActivateChangePackage(pkg, readiness)).toBe(false);
    });

    it("denies activation when draft", () => {
      const pkg = makePackage({ status: "draft" });
      const readiness = { ready: true, blockers: [], warnings: [] };
      expect(canActivateChangePackage(pkg, readiness)).toBe(false);
    });
  });

  describe("summarizeRollbackReferences", () => {
    it("extracts rollback steps and notes", () => {
      const pkg = makePackage({
        rollbackReference: {
          rollbackSteps: ["step1", "step2"],
          rollbackNotes: "Manual rollback required",
        },
      });
      const out = summarizeRollbackReferences(pkg);
      expect(out.rollbackSteps).toEqual(["step1", "step2"]);
      expect(out.rollbackNotes).toBe("Manual rollback required");
    });
  });

  describe("computeChangeBadge", () => {
    it("returns correct badge for each status", () => {
      expect(computeChangeBadge(makePackage({ status: "draft" }))).toBe("draft");
      expect(computeChangeBadge(makePackage({ status: "review" }))).toBe("pending_review");
      expect(computeChangeBadge(makePackage({ status: "approved" }))).toBe("approved");
      expect(computeChangeBadge(makePackage({ status: "scheduled" }))).toBe("scheduled");
      expect(computeChangeBadge(makePackage({ status: "active" }))).toBe("active");
      expect(computeChangeBadge(makePackage({ status: "rolled_back" }))).toBe("rolled_back");
      expect(computeChangeBadge(makePackage({ status: "archived" }))).toBe("archived");
    });
  });
});

describe("document-operations-change-view-model", () => {
  it("maps to release card", () => {
    const pkg = makePackage({ status: "approved" });
    const summary = {
      affectedDomains: ["rules_console"],
      affectedRulesCount: 0,
      affectedProfilesCount: 0,
      affectedTemplatesCount: 0,
      affectedPlaybooksCount: 0,
      affectedControlsCount: 0,
      affectedOptimizationProfilesCount: 0,
      expectedImpact: "Affects rules_console",
    };
    const readiness = { ready: true, blockers: [], warnings: [] };
    const out = mapToReleaseCard(pkg, summary, readiness);
    expect(out.packageCode).toBe("PKG-001");
    expect(out.affectedDomains).toContain("rules_console");
  });

  it("maps package item to list row", () => {
    const item = makeItem();
    const out = mapPackageItemToListRow(item);
    expect(out.itemDomain).toBe("rules_console");
    expect(out.intendedChangeType).toBe("update");
  });

  it("maps to rollout timeline", () => {
    const events = [
      { eventType: "activated", actorLabel: "admin", createdAt: "2026-01-02" },
      { eventType: "approved", actorLabel: "reviewer", createdAt: "2026-01-01" },
    ];
    const out = mapToRolloutTimeline(events);
    expect(out.events).toHaveLength(2);
    expect(out.events[0]!.eventType).toBe("activated");
  });

  it("maps to admin summary panel", () => {
    const packages = [
      makePackage({ status: "active" }),
      makePackage({ id: "p2", status: "draft" }),
    ];
    const releaseCards = packages.map((p) => ({
      id: p.id,
      packageCode: p.packageCode,
      title: p.title,
      status: p.status,
      badge: "draft" as const,
      affectedDomains: [] as string[],
      readinessLabel: "ready",
      activationWindowLabel: "—",
    }));
    const out = mapToAdminSummaryPanel(packages, releaseCards);
    expect(out.activeCount).toBe(1);
    expect(out.draftCount).toBe(1);
  });
});

describe("document-operations-change-timeline", () => {
  it("maps change event to timeline entry", () => {
    const out = mapChangeEventToTimelineEntry(
      "activated",
      {},
      "internal",
      "admin",
      "2026-01-01"
    );
    expect(out.eventKind).toBe("audit_trace_entry");
    expect(out.actorLabel).toBe("admin");
  });
});

describe("regression: draft/scheduled not live", () => {
  it("draft and scheduled packages do not count as active", () => {
    const packages = [
      makePackage({ status: "draft" }),
      makePackage({ id: "p2", status: "scheduled" }),
    ];
    const releaseCards = packages.map((p) => ({
      id: p.id,
      packageCode: p.packageCode,
      title: p.title,
      status: p.status,
      badge: "draft" as const,
      affectedDomains: [] as string[],
      readinessLabel: "ready",
      activationWindowLabel: "—",
    }));
    const out = mapToAdminSummaryPanel(packages, releaseCards);
    expect(out.activeCount).toBe(0);
    expect(out.scheduledCount).toBe(1);
    expect(out.draftCount).toBe(1);
  });
});
