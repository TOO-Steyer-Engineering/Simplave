import { describe, it, expect } from "vitest";
import type { AttachmentViewModel } from "../attachment-types";
import {
  deriveAttachmentViewerFromCurrentFileSection,
  deriveAttachmentViewerFromResolvedAttachment,
} from "../attachment-viewer-state";
import { buildDocumentDetailCurrentFileSectionState } from "../document-detail-current-file";

function baseAttachment(overrides: Partial<AttachmentViewModel> = {}): AttachmentViewModel {
  return {
    id: "a1",
    documentType: "platform_document",
    documentId: "d1",
    label: null,
    fileName: "doc.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1,
    bucketName: "b",
    objectPath: "p",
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

describe("deriveAttachmentViewerFromResolvedAttachment", () => {
  it("returns unavailable when availability is not available", () => {
    const a = baseAttachment({ availabilityStatus: "access_denied" });
    const d = deriveAttachmentViewerFromResolvedAttachment(a);
    expect(d.kind).toBe("unavailable");
    if (d.kind === "unavailable") expect(d.attachment).toBe(a);
  });

  it("returns preview_embed when available and previewUrl set", () => {
    const a = baseAttachment({ previewUrl: "https://signed/preview" });
    const d = deriveAttachmentViewerFromResolvedAttachment(a);
    expect(d.kind).toBe("preview_embed");
    if (d.kind === "preview_embed") expect(d.previewUrl).toBe("https://signed/preview");
  });

  it("returns actions_only when available but no previewUrl", () => {
    const a = baseAttachment({ previewUrl: null, downloadUrl: "https://signed/dl" });
    const d = deriveAttachmentViewerFromResolvedAttachment(a);
    expect(d.kind).toBe("actions_only");
  });
});

describe("deriveAttachmentViewerFromCurrentFileSection", () => {
  it("returns null for absent or unresolved", () => {
    expect(deriveAttachmentViewerFromCurrentFileSection({ kind: "absent" })).toBeNull();
    expect(deriveAttachmentViewerFromCurrentFileSection({ kind: "unresolved_reference" })).toBeNull();
  });

  it("matches derive from resolved attachment", () => {
    const id = "550e8400-e29b-41d4-a716-446655440000";
    const vm = baseAttachment({ previewUrl: "https://x/p" });
    const section = buildDocumentDetailCurrentFileSectionState(id, [vm]);
    const d1 = deriveAttachmentViewerFromCurrentFileSection(section);
    const d2 = deriveAttachmentViewerFromResolvedAttachment(vm);
    expect(d1).toEqual(d2);
  });
});
