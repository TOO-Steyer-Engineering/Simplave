import { describe, it, expect } from "vitest";
import {
  runPrintCheck,
  getVariablesBySource,
  getAllDocumentVariableKeys,
  DOCUMENT_VARIABLE_REGISTRY,
  type DocumentTemplateContext,
} from "./document-template-integration";

function makeCtx(overrides: Partial<DocumentTemplateContext> = {}): DocumentTemplateContext {
  return {
    template: { templateId: "tpl-1", templateName: "Default", scope: "tenant_default", source: "tenant_default", legalEntityId: null },
    documentType: "invoice",
    documentId: "inv-001",
    documentNumber: "RE-2026-001",
    documentStatus: "sent",
    snapshotPresent: true,
    legalEntityId: "le-1",
    legalEntityName: "Firma GmbH",
    ...overrides,
  };
}

describe("runPrintCheck", () => {
  it("returns output-ready when all conditions met", () => {
    const result = runPrintCheck(makeCtx());
    expect(result.isOutputReady).toBe(true);
    expect(result.blockers).toHaveLength(0);
  });

  it("blocks when no template", () => {
    const result = runPrintCheck(makeCtx({ template: null }));
    expect(result.isOutputReady).toBe(false);
    expect(result.blockers.some((b) => b.key === "no_template")).toBe(true);
  });

  it("blocks when snapshot missing on sent status", () => {
    const result = runPrintCheck(makeCtx({ snapshotPresent: false, documentStatus: "sent" }));
    expect(result.isOutputReady).toBe(false);
    expect(result.blockers.some((b) => b.key === "no_snapshot")).toBe(true);
  });

  it("does not block snapshot on draft status", () => {
    const result = runPrintCheck(makeCtx({ snapshotPresent: false, documentStatus: "draft" }));
    expect(result.blockers.some((b) => b.key === "no_snapshot")).toBe(false);
  });

  it("warns when no legal entity", () => {
    const result = runPrintCheck(makeCtx({ legalEntityId: null }));
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it("warns when no document number", () => {
    const result = runPrintCheck(makeCtx({ documentNumber: null }));
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});

describe("variable registry", () => {
  it("has variables for all four sources", () => {
    const sources = new Set(DOCUMENT_VARIABLE_REGISTRY.map((v) => v.source));
    expect(sources).toContain("company.branding");
    expect(sources).toContain("company.defaults");
    expect(sources).toContain("template.meta");
    expect(sources).toContain("document.context");
  });

  it("filters by source", () => {
    const branding = getVariablesBySource("company.branding");
    expect(branding.length).toBeGreaterThan(0);
    expect(branding.every((v) => v.source === "company.branding")).toBe(true);
  });

  it("returns all keys", () => {
    const keys = getAllDocumentVariableKeys();
    expect(keys.length).toBe(DOCUMENT_VARIABLE_REGISTRY.length);
    expect(keys.every((k) => typeof k === "string")).toBe(true);
  });

  it("includes document.subject", () => {
    expect(getAllDocumentVariableKeys()).toContain("document.subject");
  });
});
