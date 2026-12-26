/**
 * D23: End-to-End Document Flow Verification
 * Integration tests covering the combined decision flows across
 * document-chain, document-versioning, document-delivery, and document-provenance.
 */

import { describe, it, expect } from "vitest";

import {
  isSnapshotRequiredForDocumentStatus,
  type DocumentLifecycleStage,
  type DocumentChainType,
} from "./document-lifecycle";

import {
  canEditDocumentInPlace,
  requiresNewDocumentRevision,
  getDocumentVersioningDecision,
  buildNextDocumentRevisionContext,
  summarizeDocumentRevisionState,
} from "./document-versioning";

import {
  buildDocumentDeliveryContext,
  validateDocumentDeliveryContext,
  summarizeDocumentDelivery,
} from "./document-delivery";

import {
  validateDocumentProvenance,
  summarizeDocumentProvenance,
  type DocumentProvenance,
} from "./document-provenance";

describe("D23: Combined Decision Flow – Snapshot + Versioning", () => {
  const stages: DocumentLifecycleStage[] = [
    "draft", "sent", "finalized", "paid", "void", "accepted", "rejected", "overdue",
  ];
  const docTypes: DocumentChainType[] = ["quote", "invoice", "credit_note"];

  it("draft documents are always editable in-place", () => {
    for (const dt of docTypes) {
      expect(canEditDocumentInPlace(dt, "draft")).toBe(true);
      expect(isSnapshotRequiredForDocumentStatus("draft")).toBe(false);
    }
  });

  it("sent documents require snapshot and disallow in-place edit", () => {
    for (const dt of docTypes) {
      expect(canEditDocumentInPlace(dt, "sent")).toBe(false);
      expect(isSnapshotRequiredForDocumentStatus("sent")).toBe(true);
      expect(requiresNewDocumentRevision(dt, "sent")).toBe(true);
    }
  });

  it("void/rejected documents are terminal – no edit, no revision", () => {
    for (const dt of docTypes) {
      expect(canEditDocumentInPlace(dt, "void")).toBe(false);
      expect(requiresNewDocumentRevision(dt, "void")).toBe(false);
      expect(canEditDocumentInPlace(dt, "rejected")).toBe(false);
      expect(requiresNewDocumentRevision(dt, "rejected")).toBe(false);
    }
  });

  it("versioning decision aligns with snapshot requirement", () => {
    for (const stage of stages) {
      const snapshotRequired = isSnapshotRequiredForDocumentStatus(stage);
      const decision = getDocumentVersioningDecision({
        documentId: "test",
        documentType: "invoice",
        currentStage: stage,
        currentRevisionNumber: 1,
        parentDocumentId: null,
      });

      if (stage === "draft" || stage === "overdue") {
        expect(decision.canEditInPlace).toBe(true);
      } else if (stage === "void" || stage === "rejected") {
        expect(decision.action).toBe("no_edit_allowed");
      } else {
        expect(decision.requiresNewRevision).toBe(true);
        expect(snapshotRequired).toBe(true);
      }
    }
  });
});

describe("D23: Combined Decision Flow – Versioning + Delivery", () => {
  it("delivery context is valid for a sent invoice with all data", () => {
    const ctx = buildDocumentDeliveryContext({
      documentType: "invoice",
      documentId: "inv-e2e-1",
      revisionNumber: 1,
      lifecycleStage: "sent",
      snapshotPresent: true,
      templateId: "tpl-1",
      templateName: "Standard",
      legalEntityId: "le-1",
      legalEntityName: "TestCo",
      deliveryChannel: "manual_download",
    });

    const validation = validateDocumentDeliveryContext(ctx);
    expect(validation.valid).toBe(true);
    expect(ctx.warnings).toHaveLength(0);
  });

  it("delivery context has warnings for missing snapshot/entity/template", () => {
    const ctx = buildDocumentDeliveryContext({
      documentType: "quote",
      documentId: "q-e2e-1",
      revisionNumber: 1,
      lifecycleStage: "sent",
      snapshotPresent: false,
      deliveryChannel: "manual_download",
    });

    expect(ctx.warnings).toContain("company.delivery.warnings.noSnapshot");
    expect(ctx.warnings).toContain("company.delivery.warnings.noLegalEntity");
    expect(ctx.warnings).toContain("company.delivery.warnings.noTemplate");
    const validation = validateDocumentDeliveryContext(ctx);
    expect(validation.valid).toBe(true);
  });

  it("revision increment produces valid delivery context", () => {
    const next = buildNextDocumentRevisionContext({
      documentId: "inv-1",
      documentType: "invoice",
      currentStage: "sent",
      currentRevisionNumber: 1,
      parentDocumentId: null,
    });

    const deliveryCtx = buildDocumentDeliveryContext({
      documentType: "invoice",
      documentId: "inv-2",
      revisionNumber: next.nextRevisionNumber,
      lifecycleStage: "sent",
      snapshotPresent: true,
      templateId: "tpl-1",
      templateName: "Standard",
      legalEntityId: "le-1",
      legalEntityName: "TestCo",
      deliveryChannel: "manual_download",
    });

    expect(deliveryCtx.revisionNumber).toBe(2);
    expect(validateDocumentDeliveryContext(deliveryCtx).valid).toBe(true);
  });
});

describe("D23: Combined Decision Flow – Provenance + Delivery", () => {
  function buildTestProvenance(overrides: Partial<DocumentProvenance> = {}): DocumentProvenance {
    return {
      documentType: "invoice",
      documentId: "inv-prov-1",
      lifecycleStage: "sent",
      legalEntity: { resolvedId: "le-1", source: "explicit" },
      template: { resolvedId: "tpl-1", resolvedName: "Standard", source: "tenant_default" },
      snapshot: { present: true, source: "persisted" },
      renderMode: "snapshot",
      warnings: { items: [], count: 0 },
      createdAt: "2026-03-08T12:00:00Z",
      ...overrides,
    };
  }

  it("provenance and delivery summaries are both valid for complete data", () => {
    const prov = buildTestProvenance();
    expect(validateDocumentProvenance(prov).valid).toBe(true);

    const deliveryCtx = buildDocumentDeliveryContext({
      documentType: prov.documentType,
      documentId: prov.documentId,
      revisionNumber: 1,
      lifecycleStage: prov.lifecycleStage,
      snapshotPresent: prov.snapshot.present,
      templateId: prov.template.resolvedId,
      templateName: prov.template.resolvedName,
      legalEntityId: prov.legalEntity.resolvedId,
      legalEntityName: "TestCo",
      deliveryChannel: "manual_download",
    });

    expect(validateDocumentDeliveryContext(deliveryCtx).valid).toBe(true);
    expect(summarizeDocumentProvenance(prov)).toContain("invoice");
    expect(summarizeDocumentDelivery(deliveryCtx)).toContain("invoice");
  });

  it("legacy document without snapshot produces warnings in both provenance and delivery", () => {
    const prov = buildTestProvenance({
      snapshot: { present: false, source: "legacy_live_fallback" },
      renderMode: "live",
      warnings: { items: ["snapshot missing"], count: 1 },
    });

    expect(validateDocumentProvenance(prov).valid).toBe(true);
    expect(prov.snapshot.present).toBe(false);

    const deliveryCtx = buildDocumentDeliveryContext({
      documentType: prov.documentType,
      documentId: prov.documentId,
      revisionNumber: 1,
      lifecycleStage: prov.lifecycleStage,
      snapshotPresent: false,
      deliveryChannel: "manual_download",
    });

    expect(deliveryCtx.warnings).toContain("company.delivery.warnings.noSnapshot");
  });
});

describe("D23: Legacy / Edge Case Handling", () => {
  it("revision state summary handles revision 1 without parent", () => {
    const summary = summarizeDocumentRevisionState({
      documentType: "invoice",
      lifecycleStage: "draft",
      revisionNumber: 1,
      parentDocumentId: null,
      isCurrentRevision: true,
    });
    expect(summary).toBe("Rev. 1");
  });

  it("delivery validation rejects invalid revision number", () => {
    const result = validateDocumentDeliveryContext({
      documentType: "invoice",
      documentId: "inv-1",
      revisionNumber: 0,
      deliveryChannel: "manual_download",
      deliveredAt: "2026-03-08T12:00:00Z",
    });
    expect(result.valid).toBe(false);
  });

  it("provenance validation rejects incomplete data", () => {
    const result = validateDocumentProvenance({
      documentType: "invoice",
    });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("overdue stage allows edit in-place", () => {
    expect(canEditDocumentInPlace("invoice", "overdue")).toBe(false);
    const decision = getDocumentVersioningDecision({
      documentId: "test",
      documentType: "invoice",
      currentStage: "overdue",
      currentRevisionNumber: 1,
      parentDocumentId: null,
    });
    expect(decision.canEditInPlace).toBe(true);
  });
});
