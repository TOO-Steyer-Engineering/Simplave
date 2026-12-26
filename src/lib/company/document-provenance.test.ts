/**
 * D18: Document Provenance Tests
 * Tests pure functions: validateDocumentProvenance, summarizeDocumentProvenance.
 */

import { describe, it, expect } from "vitest";
import {
  validateDocumentProvenance,
  summarizeDocumentProvenance,
  type DocumentProvenance,
} from "./document-provenance";

const VALID_PROVENANCE: DocumentProvenance = {
  documentType: "invoice",
  documentId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  lifecycleStage: "sent",
  legalEntity: {
    resolvedId: "11111111-2222-3333-4444-555555555555",
    source: "primary",
  },
  template: {
    resolvedId: null,
    resolvedName: null,
    source: "none",
  },
  snapshot: {
    present: true,
    source: "persisted",
  },
  renderMode: "snapshot",
  warnings: { items: [], count: 0 },
  createdAt: "2026-03-08T12:00:00.000Z",
};

describe("validateDocumentProvenance", () => {
  it("returns valid for a complete provenance", () => {
    const result = validateDocumentProvenance(VALID_PROVENANCE);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("returns invalid for null", () => {
    const result = validateDocumentProvenance(null);
    expect(result.valid).toBe(false);
  });

  it("returns invalid for missing documentType", () => {
    const { documentType, ...rest } = VALID_PROVENANCE;
    const result = validateDocumentProvenance(rest);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing or invalid documentType.");
  });

  it("returns invalid for missing legalEntity", () => {
    const { legalEntity, ...rest } = VALID_PROVENANCE;
    const result = validateDocumentProvenance(rest);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing legalEntity block.");
  });

  it("returns invalid for missing snapshot", () => {
    const { snapshot, ...rest } = VALID_PROVENANCE;
    const result = validateDocumentProvenance(rest);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Missing snapshot block.");
  });
});

describe("summarizeDocumentProvenance", () => {
  it("produces a pipe-separated summary", () => {
    const summary = summarizeDocumentProvenance(VALID_PROVENANCE);
    expect(summary).toContain("invoice");
    expect(summary).toContain("sent");
    expect(summary).toContain("primary");
    expect(summary).toContain("Snapshot: yes (persisted)");
    expect(summary).toContain("Render: snapshot");
  });

  it("includes warnings count when present", () => {
    const prov: DocumentProvenance = {
      ...VALID_PROVENANCE,
      warnings: { items: ["company.snapshot.warnings.noSnapshotAvailable"], count: 1 },
    };
    const summary = summarizeDocumentProvenance(prov);
    expect(summary).toContain("Warnings (1)");
  });

  it("handles no legal entity", () => {
    const prov: DocumentProvenance = {
      ...VALID_PROVENANCE,
      legalEntity: { resolvedId: null, source: "none" },
    };
    const summary = summarizeDocumentProvenance(prov);
    expect(summary).toContain("Legal Entity: none (none)");
  });

  it("handles no template", () => {
    const summary = summarizeDocumentProvenance(VALID_PROVENANCE);
    expect(summary).toContain("Template: none");
  });

  it("includes template name when present", () => {
    const prov: DocumentProvenance = {
      ...VALID_PROVENANCE,
      template: {
        resolvedId: "tpl-id",
        resolvedName: "Standard Invoice",
        source: "tenant_default",
      },
    };
    const summary = summarizeDocumentProvenance(prov);
    expect(summary).toContain("Template: Standard Invoice (tenant_default)");
  });
});
