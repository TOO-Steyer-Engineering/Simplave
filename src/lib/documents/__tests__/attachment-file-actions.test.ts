import { describe, it, expect } from "vitest";
import { getAttachmentFileActionsVisibility } from "../attachment-file-actions";

describe("getAttachmentFileActionsVisibility", () => {
  it("download only still offers Office open via download URL", () => {
    const v = getAttachmentFileActionsVisibility({ downloadUrl: "https://d", previewUrl: null });
    expect(v.showDownloadAction).toBe(true);
    expect(v.showPreviewAction).toBe(true);
    expect(v.showAnyAction).toBe(true);
  });

  it("preview only", () => {
    const v = getAttachmentFileActionsVisibility({ downloadUrl: null, previewUrl: "https://p" });
    expect(v.showDownloadAction).toBe(false);
    expect(v.showPreviewAction).toBe(true);
    expect(v.showAnyAction).toBe(true);
  });

  it("both URLs", () => {
    const v = getAttachmentFileActionsVisibility({ downloadUrl: "https://d", previewUrl: "https://p" });
    expect(v.showDownloadAction).toBe(true);
    expect(v.showPreviewAction).toBe(true);
    expect(v.showAnyAction).toBe(true);
  });

  it("no URLs — no actions", () => {
    const v = getAttachmentFileActionsVisibility({ downloadUrl: null, previewUrl: null });
    expect(v.showAnyAction).toBe(false);
  });

  it("Attachment-ID ohne Signed URL bleibt öffenbar", () => {
    const v = getAttachmentFileActionsVisibility({
      downloadUrl: null,
      previewUrl: null,
      attachmentId: "file-9",
    });
    expect(v.showDownloadAction).toBe(true);
    expect(v.showPreviewAction).toBe(true);
    expect(v.showAnyAction).toBe(true);
  });
});
