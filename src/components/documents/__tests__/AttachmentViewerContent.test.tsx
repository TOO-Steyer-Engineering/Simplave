/** @vitest-environment jsdom */

import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AttachmentViewerContent } from "../AttachmentViewerContent";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";
import type { AttachmentViewerResolvedDerivedState } from "@/lib/documents/attachment-viewer-state";

function baseVm(overrides: Partial<AttachmentViewModel> = {}): AttachmentViewModel {
  return {
    id: "f1",
    documentType: "platform_document",
    documentId: "d1",
    label: null,
    fileName: "x.pdf",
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

const labels = {
  panelTitle: "Inline preview",
  embedTitle: "Preview frame",
  unavailableInline: "No inline preview while unavailable.",
  noEmbedInline: "No embedded preview — use links below.",
};

describe("AttachmentViewerContent", () => {
  it("bettet die Fläche ein ohne Workspace-Link", () => {
    const resolved: AttachmentViewerResolvedDerivedState = {
      kind: "preview_embed",
      attachment: baseVm({ previewUrl: "https://example.com/preview.pdf" }),
      previewUrl: "https://example.com/preview.pdf",
    };
    const { container } = render(<AttachmentViewerContent resolved={resolved} labels={labels} />);
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.querySelector("a[href*='/dashboard/office']")).toBeNull();
  });

  it("shows unavailable message without iframe", () => {
    const resolved: AttachmentViewerResolvedDerivedState = {
      kind: "unavailable",
      attachment: baseVm({ availabilityStatus: "access_denied" }),
    };
    render(<AttachmentViewerContent resolved={resolved} labels={labels} />);
    expect(screen.getByText("No inline preview while unavailable.")).toBeTruthy();
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("shows actions_only hint without iframe", () => {
    const resolved: AttachmentViewerResolvedDerivedState = {
      kind: "actions_only",
      attachment: baseVm({ downloadUrl: "https://x/dl" }),
    };
    render(<AttachmentViewerContent resolved={resolved} labels={labels} />);
    expect(screen.getByText("No embedded preview — use links below.")).toBeTruthy();
    expect(document.querySelector("iframe")).toBeNull();
  });
});
