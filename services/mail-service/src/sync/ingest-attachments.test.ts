import { describe, expect, it } from "vitest";

import { shouldSkipExistingAttachment } from "./ingest.js";

describe("shouldSkipExistingAttachment", () => {
  it("überspringt bei gleichem sha256", () => {
    expect(
      shouldSkipExistingAttachment([{ sha256: "abc123", contentId: null }], {
        sha256: "abc123",
        contentId: null,
      }),
    ).toBe(true);
  });

  it("überspringt bei gleicher content_id wenn gesetzt", () => {
    expect(
      shouldSkipExistingAttachment([{ sha256: "other", contentId: "cid-a" }], {
        sha256: "newhash",
        contentId: "cid-a",
      }),
    ).toBe(true);
  });

  it("fügt neues Attachment nicht überspringen", () => {
    expect(
      shouldSkipExistingAttachment([{ sha256: "abc123", contentId: "cid-a" }], {
        sha256: "def456",
        contentId: null,
      }),
    ).toBe(false);
  });

  it("fügt neues Attachment mit anderer content_id nicht überspringen", () => {
    expect(
      shouldSkipExistingAttachment([{ sha256: "abc123", contentId: "cid-a" }], {
        sha256: "def456",
        contentId: "cid-b",
      }),
    ).toBe(false);
  });
});
