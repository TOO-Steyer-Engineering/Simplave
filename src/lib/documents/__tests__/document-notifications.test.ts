import { describe, it, expect } from "vitest";
import {
  buildDocumentNotifications,
  summarizeDocumentNotifications,
  groupNotificationsByChannel,
  getNotificationRecipientsForContext,
} from "../document-notifications";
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

describe("buildDocumentNotifications", () => {
  it("produces status_changed notification for default context", () => {
    const notifications = buildDocumentNotifications(makeCtx());
    expect(notifications.length).toBeGreaterThanOrEqual(1);
    expect(notifications.some((n) => n.kind === "status_transition")).toBe(true);
  });

  it("produces guard_blocked notification when blocking issues present", () => {
    const notifications = buildDocumentNotifications(makeCtx({ hasBlockingGuardIssues: true }));
    expect(notifications.some((n) => n.kind === "readiness_blocked")).toBe(true);
  });

  it("produces compliance_violation notification", () => {
    const notifications = buildDocumentNotifications(makeCtx({ complianceReady: false }));
    expect(notifications.some((n) => n.kind === "compliance_violation")).toBe(true);
  });

  it("produces chain_conflict notification", () => {
    const notifications = buildDocumentNotifications(makeCtx({ chainReady: false }));
    expect(notifications.some((n) => n.kind === "chain_conflict")).toBe(true);
  });

  it("produces consequence_failed notification", () => {
    const notifications = buildDocumentNotifications(makeCtx({ hasConsequenceFailures: true }));
    expect(notifications.some((n) => n.kind === "consequence_failed")).toBe(true);
    expect(notifications.some((n) => n.severity === "critical")).toBe(true);
  });

  it("produces attachment_missing notification", () => {
    const notifications = buildDocumentNotifications(makeCtx({ missingAttachmentCodes: ["receipt_scan"] }));
    expect(notifications.some((n) => n.kind === "attachment_missing")).toBe(true);
  });

  it("deduplicates identical triggers on same channel", () => {
    const notifications = buildDocumentNotifications(makeCtx({ hasBlockingGuardIssues: true }));
    const guardNotifs = notifications.filter((n) => n.triggerCode === "guard_blocked");
    const channels = new Set(guardNotifs.map((n) => n.channel));
    expect(guardNotifs.length).toBe(channels.size);
  });

  it("returns empty for unsupported document type", () => {
    const notifications = buildDocumentNotifications(makeCtx({ documentType: "unknown_type" }));
    expect(notifications).toHaveLength(0);
  });
});

describe("summarizeDocumentNotifications", () => {
  it("returns correct totals", () => {
    const notifications = buildDocumentNotifications(makeCtx({ hasBlockingGuardIssues: true }));
    const summary = summarizeDocumentNotifications(notifications);
    expect(summary.total).toBe(notifications.length);
  });
});

describe("groupNotificationsByChannel", () => {
  it("groups by channel", () => {
    const notifications = buildDocumentNotifications(makeCtx({ hasBlockingGuardIssues: true }));
    const grouped = groupNotificationsByChannel(notifications);
    const totalGrouped = Object.values(grouped).reduce((s, arr) => s + arr.length, 0);
    expect(totalGrouped).toBe(notifications.length);
  });
});

describe("getNotificationRecipientsForContext", () => {
  it("returns unique recipients", () => {
    const recipients = getNotificationRecipientsForContext(makeCtx({ hasBlockingGuardIssues: true }));
    const kinds = recipients.map((r) => r.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
  });
});
