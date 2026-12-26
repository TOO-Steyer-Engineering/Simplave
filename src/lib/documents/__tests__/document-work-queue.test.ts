import { describe, it, expect } from "vitest";
import { buildDocumentWorkQueue, summarizeDocumentInbox, groupDocumentWorkItemsByPriority, sortDocumentWorkItems } from "../document-work-queue";
import { classifyDocumentException, buildDocumentExceptionSummary, summarizeOpenExceptions, getRecommendedResolutionHints } from "../document-exception-handling";
import { applyDocumentQueueFilters, buildDocumentQueueFilterOptions } from "../document-work-queue-filters";
import { computeDocumentWorkQueueStats, computeInboxSummaryBuckets } from "../document-work-queue-stats";
import type { DocumentWorkQueueBuildContext } from "../document-work-queue-types";

function makeCtx(overrides: Partial<DocumentWorkQueueBuildContext> = {}): DocumentWorkQueueBuildContext {
  return { documentType: "receipt", documentId: "r-1", documentLabel: "Receipt #1", currentStatus: "draft", hasBlockingGuardIssues: false, complianceReady: true, chainReady: true, hasConsequenceFailures: false, missingAttachmentCodes: [], openReasonCodes: [], escalationCodes: [], followUpKinds: [], notificationTriggerCodes: [], ...overrides };
}

describe("buildDocumentWorkQueue", () => {
  it("returns empty for clean context", () => {
    expect(buildDocumentWorkQueue([makeCtx()])).toHaveLength(0);
  });

  it("creates readiness blocker item", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true })]);
    expect(items.some((i) => i.kind === "readiness_blocker")).toBe(true);
  });

  it("creates chain conflict item", () => {
    const items = buildDocumentWorkQueue([makeCtx({ chainReady: false })]);
    expect(items.some((i) => i.kind === "chain_conflict")).toBe(true);
  });

  it("creates consequence failure item", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasConsequenceFailures: true })]);
    expect(items.some((i) => i.kind === "consequence_failure" && i.priority === "critical")).toBe(true);
  });

  it("creates attachment missing items", () => {
    const items = buildDocumentWorkQueue([makeCtx({ missingAttachmentCodes: ["scan", "receipt"] })]);
    expect(items.filter((i) => i.kind === "attachment_missing")).toHaveLength(2);
  });
});

describe("summarizeDocumentInbox", () => {
  it("summarizes all items", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true, chainReady: false })]);
    const inbox = summarizeDocumentInbox(items);
    expect(inbox.stats.totalItems).toBe(items.length);
    expect(inbox.stats.totalOpen).toBe(items.length);
  });
});

describe("groupDocumentWorkItemsByPriority", () => {
  it("groups items", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true, hasConsequenceFailures: true })]);
    const grouped = groupDocumentWorkItemsByPriority(items);
    expect(Object.keys(grouped).length).toBeGreaterThan(0);
  });
});

describe("sortDocumentWorkItems", () => {
  it("sorts by priority descending", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true, hasConsequenceFailures: true })]);
    const sorted = sortDocumentWorkItems(items, "priority");
    expect(sorted[0].priority).toBe("critical");
  });
});

describe("classifyDocumentException", () => {
  it("classifies readiness blocker as blocking", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true })]);
    expect(classifyDocumentException(items[0])).toBe("blocking");
  });
});

describe("buildDocumentExceptionSummary", () => {
  it("counts exceptions", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true, chainReady: false })]);
    const summary = buildDocumentExceptionSummary(items);
    expect(summary.totalExceptions).toBe(items.length);
  });
});

describe("summarizeOpenExceptions", () => {
  it("counts open exceptions", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasConsequenceFailures: true })]);
    const open = summarizeOpenExceptions(items);
    expect(open.critical).toBeGreaterThan(0);
  });
});

describe("getRecommendedResolutionHints", () => {
  it("returns hints for blocking items", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true })]);
    const hints = getRecommendedResolutionHints(items[0]);
    expect(hints.length).toBeGreaterThan(0);
  });
});

describe("applyDocumentQueueFilters", () => {
  it("filters by document type", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true }), makeCtx({ documentType: "dunning", documentId: "d-1", hasBlockingGuardIssues: true })]);
    const filtered = applyDocumentQueueFilters(items, { documentType: "dunning" });
    expect(filtered.every((i) => i.documentType === "dunning")).toBe(true);
  });

  it("filters by search", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true })]);
    const filtered = applyDocumentQueueFilters(items, { search: "Receipt" });
    expect(filtered.length).toBeGreaterThan(0);
  });
});

describe("buildDocumentQueueFilterOptions", () => {
  it("returns unique filter options", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true })]);
    const options = buildDocumentQueueFilterOptions(items);
    expect(options.documentType).toContain("receipt");
  });
});

describe("computeDocumentWorkQueueStats", () => {
  it("computes stats", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true })]);
    const stats = computeDocumentWorkQueueStats(items);
    expect(stats.totalItems).toBe(items.length);
  });
});

describe("computeInboxSummaryBuckets", () => {
  it("returns priority buckets", () => {
    const items = buildDocumentWorkQueue([makeCtx({ hasBlockingGuardIssues: true })]);
    const buckets = computeInboxSummaryBuckets(items);
    expect(buckets.length).toBe(4);
  });
});
