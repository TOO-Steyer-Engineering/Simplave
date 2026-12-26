/**
 * Document Chain: locationId wird an die zentrale Snapshot-/Context-Schicht durchgereicht.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

const getSnapshotOrEffectiveContext = vi.hoisted(() => vi.fn());

vi.mock("../legal-entity-assignment", () => ({
  resolveInvoiceLegalEntityAssignment: vi.fn().mockResolvedValue({
    legalEntityId: "le-1",
    source: "explicit",
  }),
}));

vi.mock("@/lib/templates/resolve-template", () => ({
  resolveTemplate: vi.fn().mockResolvedValue({
    templateId: "tpl-1",
    templateName: "Template",
    source: "tenant_default",
  }),
}));

vi.mock("../snapshot", () => ({
  getSnapshotOrEffectiveContext,
  buildCompanySnapshotForConsumer: vi.fn(),
}));

vi.mock("@/lib/company/letterhead-profiles.server", () => ({
  resolveLetterheadProfile: vi.fn().mockResolvedValue({
    source: "none",
    format: "pdf",
    useLetterhead: false,
    pdfUrl: null,
    wordUrl: null,
    htmlTemplate: null,
    fileId: null,
  }),
}));

import { getDocumentRenderContext } from "../document-chain";

describe("getDocumentRenderContext (locationId)", () => {
  beforeEach(() => {
    getSnapshotOrEffectiveContext.mockReset();
    getSnapshotOrEffectiveContext.mockResolvedValue({
      snapshot: null,
      effectiveContext: null,
      source: "live",
      warnings: [],
    });
  });

  it("übergibt locationId an getSnapshotOrEffectiveContext", async () => {
    await getDocumentRenderContext({
      tenantId: "tenant-1",
      documentType: "invoice",
      lifecycleStage: "draft",
      documentTypeId: "dt-1",
      explicitLegalEntityId: "le-1",
      locationId: "location-pass-1",
      persistedSnapshot: undefined,
    });

    expect(getSnapshotOrEffectiveContext).toHaveBeenCalledTimes(1);
    expect(getSnapshotOrEffectiveContext).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: "tenant-1",
        locationId: "location-pass-1",
        legalEntityId: "le-1",
      })
    );
  });
});
