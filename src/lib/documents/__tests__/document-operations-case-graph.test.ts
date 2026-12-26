import { describe, it, expect } from "vitest";
import {
  buildOperationCaseGraph,
  resolveUpstreamDependencies,
  resolveDownstreamDependents,
  computeDependencyBlockers,
  summarizeOperationCaseGroup,
  computeCaseGroupBadge,
} from "../document-operations-case-graph";
import { mapGroupToGraphCard, mapDependencyToListViewModel } from "../document-operations-case-graph-view-model";
import type { OperationCaseGroup, OperationCaseGroupItem, OperationCaseDependency } from "../document-operations-case-graph-types";

function makeGroup(partial: Partial<OperationCaseGroup> = {}): OperationCaseGroup {
  return {
    id: "g1",
    tenantId: "t1",
    groupCode: "grp-1",
    name: "Group 1",
    status: "active",
    coordinationType: "incident",
    summary: {},
    createdBy: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

function makeDependency(partial: Partial<OperationCaseDependency> = {}): OperationCaseDependency {
  return {
    id: "d1",
    tenantId: "t1",
    sourceDocumentId: "doc-a",
    targetDocumentId: "doc-b",
    sourceOperationId: null,
    targetOperationId: null,
    dependencyType: "blocks",
    dependencyStatus: "open",
    note: null,
    createdBy: null,
    createdAt: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

describe("document-operations-case-graph", () => {
  describe("buildOperationCaseGraph", () => {
    it("builds graph from group, items, deps", () => {
      const group = makeGroup();
      const items: OperationCaseGroupItem[] = [];
      const deps: OperationCaseDependency[] = [makeDependency()];
      const graph = buildOperationCaseGraph(group, items, deps);
      expect(graph.group.id).toBe("g1");
      expect(graph.dependencies).toHaveLength(1);
    });
  });

  describe("resolveUpstreamDependencies", () => {
    it("returns deps where target is documentId", () => {
      const deps = [makeDependency({ targetDocumentId: "doc-b" }), makeDependency({ sourceDocumentId: "doc-b", targetDocumentId: "doc-c" })];
      const up = resolveUpstreamDependencies("doc-b", deps);
      expect(up).toHaveLength(1);
      expect(up[0]!.sourceDocumentId).toBe("doc-a");
    });
  });

  describe("resolveDownstreamDependents", () => {
    it("returns deps where source is documentId", () => {
      const deps = [makeDependency({ sourceDocumentId: "doc-a" })];
      const down = resolveDownstreamDependents("doc-a", deps);
      expect(down).toHaveLength(1);
    });
  });

  describe("computeDependencyBlockers", () => {
    it("returns blockers for document with open upstream deps", () => {
      const deps = [makeDependency({ targetDocumentId: "doc-b", dependencyStatus: "open" })];
      const blockers = computeDependencyBlockers("doc-b", deps);
      expect(blockers).toHaveLength(1);
      expect(blockers[0]!.documentId).toBe("doc-a");
    });
  });

  describe("summarizeOperationCaseGroup", () => {
    it("summarizes group with item and dep counts", () => {
      const group = makeGroup();
      const items: OperationCaseGroupItem[] = [{ id: "i1", tenantId: "t1", groupId: "g1", documentId: "d1", operationId: null, itemRole: "primary", addedBy: null, addedAt: "2026-01-01" }];
      const deps = [makeDependency({ dependencyStatus: "open" })];
      const out = summarizeOperationCaseGroup(group, items, deps, 0, 0);
      expect(out.itemCount).toBe(1);
      expect(out.openDependencies).toBe(1);
    });
  });

  describe("computeCaseGroupBadge", () => {
    it("returns status as badge", () => expect(computeCaseGroupBadge(makeGroup())).toBe("active"));
  });
});

describe("document-operations-case-graph-view-model", () => {
  it("maps group to graph card", () => {
    const group = makeGroup();
    const summary = { groupId: "g1", groupCode: "grp-1", itemCount: 2, openDependencies: 1, escalationCount: 0, approvalCount: 0 };
    const out = mapGroupToGraphCard(group, summary);
    expect(out.id).toBe("g1");
    expect(out.itemCount).toBe(2);
  });

  it("maps dependency to list view model", () => {
    const dep = makeDependency();
    const out = mapDependencyToListViewModel(dep);
    expect(out.sourceDocumentId).toBe("doc-a");
    expect(out.targetDocumentId).toBe("doc-b");
  });
});
