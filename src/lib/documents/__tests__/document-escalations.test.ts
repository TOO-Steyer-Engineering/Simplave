import { describe, it, expect } from "vitest";
import { buildDocumentEscalations, summarizeDocumentEscalations } from "../document-escalations";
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

describe("buildDocumentEscalations", () => {
  it("returns empty when all clear", () => {
    const escalations = buildDocumentEscalations(makeCtx());
    expect(escalations).toHaveLength(0);
  });

  it("returns escalation for repeated guard blocks", () => {
    const escalations = buildDocumentEscalations(makeCtx({
      hasBlockingGuardIssues: true,
      openReasonCodes: ["a", "b", "c"],
    }));
    expect(escalations.some((e) => e.code === "repeated_guard_block")).toBe(true);
  });

  it("returns escalation for chain conflict", () => {
    const escalations = buildDocumentEscalations(makeCtx({ chainReady: false }));
    expect(escalations.some((e) => e.code === "unresolved_chain_conflict")).toBe(true);
  });

  it("returns escalation for consequence failure", () => {
    const escalations = buildDocumentEscalations(makeCtx({ hasConsequenceFailures: true }));
    expect(escalations.some((e) => e.code === "consequence_failure_cascade")).toBe(true);
  });

  it("returns escalation for critical attachment missing", () => {
    const escalations = buildDocumentEscalations(makeCtx({ missingAttachmentCodes: ["receipt_scan"] }));
    expect(escalations.some((e) => e.code === "critical_attachment_missing")).toBe(true);
  });

  it("returns empty for unsupported doc type", () => {
    const escalations = buildDocumentEscalations(makeCtx({ documentType: "unknown" }));
    expect(escalations).toHaveLength(0);
  });
});

describe("summarizeDocumentEscalations", () => {
  it("computes correct counts", () => {
    const escalations = buildDocumentEscalations(makeCtx({
      chainReady: false,
      hasConsequenceFailures: true,
    }));
    const summary = summarizeDocumentEscalations(escalations);
    expect(summary.total).toBe(escalations.length);
    expect(summary.total).toBeGreaterThan(0);
  });
});
