import { describe, it, expect } from "vitest";
import {
  buildDocumentMailHandoff,
  summarizeMailHandoffResult,
  type BuildMailHandoffInput,
} from "./document-mail-handoff";
import type { DocumentDeliveryContext } from "./document-delivery";

function makeDeliveryCtx(
  overrides: Partial<DocumentDeliveryContext> = {}
): DocumentDeliveryContext {
  return {
    documentType: "invoice",
    documentId: "inv-001",
    revisionNumber: 1,
    lifecycleStage: "sent",
    snapshotPresent: true,
    templateId: "tpl-1",
    templateName: "Default",
    legalEntityId: "le-1",
    legalEntityName: "Firma GmbH",
    deliveryChannel: "email",
    deliveredAt: new Date().toISOString(),
    warnings: [],
    ...overrides,
  };
}

function makeInput(overrides: Partial<BuildMailHandoffInput> = {}): BuildMailHandoffInput {
  return {
    deliveryContext: makeDeliveryCtx(),
    recipientEmail: "kunde@example.com",
    senderName: "ERP GmbH",
    replyTo: "info@erp.com",
    subject: "Rechnung INV-001",
    attachmentReference: "/api/invoice/inv-001/export.pdf",
    mailModeEnabled: true,
    hasActiveMailIdentity: true,
    ...overrides,
  };
}

describe("buildDocumentMailHandoff", () => {
  it("returns ready when all conditions met", () => {
    const result = buildDocumentMailHandoff(makeInput());
    expect(result.isReady).toBe(true);
    expect(result.status).toBe("ready");
    expect(result.payload).not.toBeNull();
    expect(result.blockers).toHaveLength(0);
  });

  it("blocks when no recipient email", () => {
    const result = buildDocumentMailHandoff(makeInput({ recipientEmail: null }));
    expect(result.isReady).toBe(false);
    expect(result.blockers.some((b) => b.key === "no_recipient")).toBe(true);
  });

  it("blocks when mail mode disabled", () => {
    const result = buildDocumentMailHandoff(makeInput({ mailModeEnabled: false }));
    expect(result.isReady).toBe(false);
    expect(result.blockers.some((b) => b.key === "mail_disabled")).toBe(true);
  });

  it("blocks when no active mail identity", () => {
    const result = buildDocumentMailHandoff(makeInput({ hasActiveMailIdentity: false }));
    expect(result.isReady).toBe(false);
    expect(result.blockers.some((b) => b.key === "no_identity")).toBe(true);
  });

  it("blocks when snapshot missing on sent status", () => {
    const ctx = makeDeliveryCtx({ snapshotPresent: false, lifecycleStage: "sent" });
    const result = buildDocumentMailHandoff(makeInput({ deliveryContext: ctx }));
    expect(result.isReady).toBe(false);
    expect(result.blockers.some((b) => b.key === "no_snapshot")).toBe(true);
  });

  it("allows draft status without snapshot blocker", () => {
    const ctx = makeDeliveryCtx({ snapshotPresent: false, lifecycleStage: "draft" });
    const result = buildDocumentMailHandoff(makeInput({ deliveryContext: ctx }));
    expect(result.blockers.some((b) => b.key === "no_snapshot")).toBe(false);
  });

  it("aggregates multiple blockers", () => {
    const result = buildDocumentMailHandoff(
      makeInput({
        recipientEmail: null,
        mailModeEnabled: false,
      })
    );
    expect(result.blockers.length).toBeGreaterThanOrEqual(2);
    expect(result.isReady).toBe(false);
  });

  it("sets payload to null when not ready", () => {
    const result = buildDocumentMailHandoff(makeInput({ recipientEmail: null }));
    expect(result.payload).toBeNull();
  });
});

describe("summarizeMailHandoffResult", () => {
  it("summarizes ready state", () => {
    const result = buildDocumentMailHandoff(makeInput());
    const summary = summarizeMailHandoffResult(result);
    expect(summary).toContain("Mail ready");
    expect(summary).toContain("kunde@example.com");
  });

  it("summarizes not-ready state with blocker keys", () => {
    const result = buildDocumentMailHandoff(makeInput({ recipientEmail: null }));
    const summary = summarizeMailHandoffResult(result);
    expect(summary).toContain("Not ready");
    expect(summary).toContain("no_recipient");
  });
});
