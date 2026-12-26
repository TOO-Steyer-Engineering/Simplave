import { describe, it, expect } from "vitest";
import {
  buildDocumentDeliveryContext,
  validateDocumentDeliveryContext,
  summarizeDocumentDelivery,
} from "./document-delivery";

describe("buildDocumentDeliveryContext", () => {
  it("builds a complete delivery context", () => {
    const ctx = buildDocumentDeliveryContext({
      documentType: "invoice",
      documentId: "inv-123",
      revisionNumber: 1,
      lifecycleStage: "sent",
      snapshotPresent: true,
      templateId: "tpl-1",
      templateName: "Standard Invoice",
      legalEntityId: "le-1",
      legalEntityName: "Acme GmbH",
      deliveryChannel: "manual_download",
    });
    expect(ctx.documentType).toBe("invoice");
    expect(ctx.documentId).toBe("inv-123");
    expect(ctx.revisionNumber).toBe(1);
    expect(ctx.snapshotPresent).toBe(true);
    expect(ctx.templateId).toBe("tpl-1");
    expect(ctx.legalEntityId).toBe("le-1");
    expect(ctx.deliveryChannel).toBe("manual_download");
    expect(ctx.deliveredAt).toBeTruthy();
    expect(ctx.warnings).toHaveLength(0);
  });

  it("adds warnings for missing snapshot", () => {
    const ctx = buildDocumentDeliveryContext({
      documentType: "invoice",
      documentId: "inv-456",
      revisionNumber: 1,
      lifecycleStage: "sent",
      snapshotPresent: false,
      deliveryChannel: "manual_download",
    });
    expect(ctx.warnings).toContain("company.delivery.warnings.noSnapshot");
    expect(ctx.warnings).toContain("company.delivery.warnings.noLegalEntity");
    expect(ctx.warnings).toContain("company.delivery.warnings.noTemplate");
  });

  it("adds warning only for missing legal entity", () => {
    const ctx = buildDocumentDeliveryContext({
      documentType: "quote",
      documentId: "q-1",
      revisionNumber: 2,
      lifecycleStage: "sent",
      snapshotPresent: true,
      templateId: "tpl-1",
      templateName: "Quote Template",
      deliveryChannel: "email",
    });
    expect(ctx.warnings).toContain("company.delivery.warnings.noLegalEntity");
    expect(ctx.warnings).not.toContain("company.delivery.warnings.noSnapshot");
    expect(ctx.warnings).not.toContain("company.delivery.warnings.noTemplate");
  });
});

describe("validateDocumentDeliveryContext", () => {
  it("validates a valid context", () => {
    const result = validateDocumentDeliveryContext({
      documentType: "invoice",
      documentId: "inv-123",
      revisionNumber: 1,
      deliveryChannel: "manual_download",
      deliveredAt: "2026-03-08T12:00:00Z",
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects null input", () => {
    const result = validateDocumentDeliveryContext(null);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Delivery context is not an object.");
  });

  it("reports missing fields", () => {
    const result = validateDocumentDeliveryContext({});
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("rejects invalid revision number", () => {
    const result = validateDocumentDeliveryContext({
      documentType: "invoice",
      documentId: "inv-123",
      revisionNumber: 0,
      deliveryChannel: "manual_download",
      deliveredAt: "2026-03-08T12:00:00Z",
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing or invalid revisionNumber.");
  });
});

describe("summarizeDocumentDelivery", () => {
  it("summarizes a full delivery context", () => {
    const summary = summarizeDocumentDelivery({
      documentType: "invoice",
      documentId: "abcdefgh-1234-5678",
      revisionNumber: 2,
      lifecycleStage: "sent",
      snapshotPresent: true,
      templateId: "tpl-1",
      templateName: "Standard Invoice",
      legalEntityId: "le-1",
      legalEntityName: "Acme GmbH",
      deliveryChannel: "manual_download",
      deliveredAt: "2026-03-08T12:00:00Z",
      warnings: [],
    });
    expect(summary).toContain("invoice");
    expect(summary).toContain("Rev. 2");
    expect(summary).toContain("Channel: manual_download");
    expect(summary).toContain("Snapshot: yes");
    expect(summary).toContain("Template: Standard Invoice");
    expect(summary).toContain("Entity: Acme GmbH");
  });

  it("includes warning count", () => {
    const summary = summarizeDocumentDelivery({
      documentType: "quote",
      documentId: "abcdefgh-1234-5678",
      revisionNumber: 1,
      lifecycleStage: "sent",
      snapshotPresent: false,
      templateId: null,
      templateName: null,
      legalEntityId: null,
      legalEntityName: null,
      deliveryChannel: "email",
      deliveredAt: "2026-03-08T12:00:00Z",
      warnings: ["w1", "w2"],
    });
    expect(summary).toContain("Warnings: 2");
    expect(summary).toContain("Snapshot: no");
    expect(summary).not.toContain("Template:");
    expect(summary).not.toContain("Entity:");
  });
});
