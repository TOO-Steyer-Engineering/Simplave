import { describe, it, expect } from "vitest";
import { buildDocumentFollowUps, summarizeDocumentFollowUps, getOpenFollowUpCount } from "../document-followups";
import type { DocumentNotificationBuildContext } from "../document-notification-types";

function makeCtx(overrides: Partial<DocumentNotificationBuildContext> = {}): DocumentNotificationBuildContext {
  return {
    documentType: "receipt",
    documentId: "r-1",
    currentStatus: "draft",
    complianceReady: true,
    chainReady: true,
    hasBlockingGuardIssues: false,
    hasConsequenceFailures: false,
    missingAttachmentCodes: [],
    openReasonCodes: [],
    evaluatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("buildDocumentFollowUps", () => {
  it("returns status_action_pending for draft status", () => {
    const tasks = buildDocumentFollowUps(makeCtx());
    expect(tasks.some((t) => t.kind === "status_action_pending")).toBe(true);
  });

  it("returns attachment_pending when attachments missing", () => {
    const tasks = buildDocumentFollowUps(makeCtx({ missingAttachmentCodes: ["receipt_scan"] }));
    expect(tasks.some((t) => t.kind === "attachment_pending")).toBe(true);
  });

  it("returns manual_resolution when guard blocks", () => {
    const tasks = buildDocumentFollowUps(makeCtx({ hasBlockingGuardIssues: true }));
    expect(tasks.some((t) => t.kind === "manual_resolution")).toBe(true);
  });

  it("returns conflict_resolution when chain not ready", () => {
    const tasks = buildDocumentFollowUps(makeCtx({ chainReady: false }));
    expect(tasks.some((t) => t.kind === "conflict_resolution")).toBe(true);
  });

  it("returns review_required when compliance not ready", () => {
    const tasks = buildDocumentFollowUps(makeCtx({ complianceReady: false }));
    expect(tasks.some((t) => t.kind === "review_required")).toBe(true);
  });

  it("returns empty for unsupported doc type", () => {
    const tasks = buildDocumentFollowUps(makeCtx({ documentType: "unknown" }));
    expect(tasks).toHaveLength(0);
  });
});

describe("summarizeDocumentFollowUps", () => {
  it("counts open tasks", () => {
    const tasks = buildDocumentFollowUps(makeCtx());
    const summary = summarizeDocumentFollowUps("receipt", "r-1", tasks);
    expect(summary.totalOpen).toBe(tasks.length);
    expect(summary.totalResolved).toBe(0);
    expect(summary.totalOverdue).toBe(0);
  });
});

describe("getOpenFollowUpCount", () => {
  it("counts open/in_progress/overdue tasks", () => {
    const tasks = buildDocumentFollowUps(makeCtx({ hasBlockingGuardIssues: true }));
    const count = getOpenFollowUpCount(tasks);
    expect(count).toBe(tasks.length);
  });
});
