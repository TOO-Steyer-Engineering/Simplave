import { describe, it, expect } from "vitest";
import type { AttachmentViewModel } from "../attachment-types";
import {
  buildDocumentDetailCurrentFileSectionState,
  resolvedCurrentFileActionVisibility,
} from "../document-detail-current-file";

function baseAttachment(overrides: Partial<AttachmentViewModel> = {}): AttachmentViewModel {
  return {
    id: "file-1",
    documentType: "platform_document",
    documentId: "doc-1",
    label: null,
    fileName: "test.pdf",
    mimeType: "application/pdf",
    sizeBytes: 100,
    bucketName: "b",
    objectPath: "o",
    storageProvider: "supabase-storage",
    availabilityStatus: "available",
    previewUrl: null,
    downloadUrl: null,
    uploadedAt: null,
    uploadedBy: null,
    sourceKind: "document_attachment",
    category: null,
    categoryLabelKey: null,
    requirementCodes: [],
    isRequiredCandidate: false,
    requirementStatusSummary: null,
    ...overrides,
  };
}

describe("buildDocumentDetailCurrentFileSectionState", () => {
  it("Case C: absent when no current_file_id", () => {
    expect(buildDocumentDetailCurrentFileSectionState(null, [])).toEqual({ kind: "absent" });
    expect(buildDocumentDetailCurrentFileSectionState(undefined, [])).toEqual({ kind: "absent" });
    expect(buildDocumentDetailCurrentFileSectionState("", [])).toEqual({ kind: "absent" });
    expect(buildDocumentDetailCurrentFileSectionState("   ", [])).toEqual({ kind: "absent" });
  });

  it("Case D: unresolved_reference when id set but no rows resolved", () => {
    const id = "550e8400-e29b-41d4-a716-446655440000";
    expect(buildDocumentDetailCurrentFileSectionState(id, [])).toEqual({ kind: "unresolved_reference" });
  });

  it("Case A/F: resolved when at least one VM returned", () => {
    const a = baseAttachment({ downloadUrl: "https://x/dl", previewUrl: null });
    const state = buildDocumentDetailCurrentFileSectionState("fid", [a]);
    expect(state.kind).toBe("resolved");
    if (state.kind === "resolved") {
      expect(state.attachment).toBe(a);
    }
  });
});

describe("resolvedCurrentFileActionVisibility — matrix A,B,E,F", () => {
  it("Case A: download URL only — Öffnen läuft dann über die Download-URL", () => {
    const v = resolvedCurrentFileActionVisibility(
      baseAttachment({ downloadUrl: "https://x/d", previewUrl: null })
    );
    expect(v.showDownloadAction).toBe(true);
    expect(v.showPreviewAction).toBe(true);
    expect(v.showAnyAction).toBe(true);
  });

  it("Case B: preview/open URL only", () => {
    const v = resolvedCurrentFileActionVisibility(
      baseAttachment({ downloadUrl: null, previewUrl: "https://x/p" })
    );
    expect(v.showDownloadAction).toBe(false);
    expect(v.showPreviewAction).toBe(true);
    expect(v.showAnyAction).toBe(true);
  });

  it("Case E: resolved file but no action URLs", () => {
    const v = resolvedCurrentFileActionVisibility(
      baseAttachment({
        downloadUrl: null,
        previewUrl: null,
        availabilityStatus: "missing_object",
      })
    );
    expect(v.showDownloadAction).toBe(false);
    expect(v.showPreviewAction).toBe(false);
    expect(v.showAnyAction).toBe(false);
  });

  it("Case F: both URLs — both actions; stable order asserted in component (download before preview)", () => {
    const v = resolvedCurrentFileActionVisibility(
      baseAttachment({ downloadUrl: "https://x/d", previewUrl: "https://x/p" })
    );
    expect(v.showDownloadAction).toBe(true);
    expect(v.showPreviewAction).toBe(true);
    expect(v.showAnyAction).toBe(true);
  });
});
