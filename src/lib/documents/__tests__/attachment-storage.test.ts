import { describe, it, expect } from "vitest";
import { parseAttachmentStorageRef, normalizeAttachmentStorageRef } from "../attachment-storage";

describe("parseAttachmentStorageRef", () => {
  it("parses standard bucket/path format", () => {
    const ref = parseAttachmentStorageRef("finance-documents/tenant-123/invoice.pdf");
    expect(ref).toEqual({
      bucketName: "finance-documents",
      objectPath: "tenant-123/invoice.pdf",
    });
  });

  it("parses leading-slash format", () => {
    const ref = parseAttachmentStorageRef("/finance-documents/tenant-123/invoice.pdf");
    expect(ref).toEqual({
      bucketName: "finance-documents",
      objectPath: "tenant-123/invoice.pdf",
    });
  });

  it("returns null for null input", () => {
    expect(parseAttachmentStorageRef(null)).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(parseAttachmentStorageRef("")).toBeNull();
  });

  it("returns null for whitespace-only string", () => {
    expect(parseAttachmentStorageRef("   ")).toBeNull();
  });

  it("returns null for bucket-only (no path)", () => {
    expect(parseAttachmentStorageRef("bucket-name")).toBeNull();
  });

  it("returns null for bucket with trailing slash only", () => {
    expect(parseAttachmentStorageRef("bucket-name/")).toBeNull();
  });

  it("handles deep nested paths", () => {
    const ref = parseAttachmentStorageRef("docs/a/b/c/d/file.txt");
    expect(ref).toEqual({
      bucketName: "docs",
      objectPath: "a/b/c/d/file.txt",
    });
  });
});

describe("normalizeAttachmentStorageRef", () => {
  it("trims whitespace from bucket and path", () => {
    const ref = normalizeAttachmentStorageRef({
      bucketName: "  my-bucket  ",
      objectPath: "  path/to/file.pdf  ",
    });
    expect(ref.bucketName).toBe("my-bucket");
    expect(ref.objectPath).toBe("path/to/file.pdf");
  });

  it("collapses double slashes in path", () => {
    const ref = normalizeAttachmentStorageRef({
      bucketName: "bucket",
      objectPath: "path//to///file.pdf",
    });
    expect(ref.objectPath).toBe("path/to/file.pdf");
  });
});

describe("AttachmentViewModel contract", () => {
  it("parsed ref from legacy storage_path yields bucket and objectPath", () => {
    const ref = parseAttachmentStorageRef("employee-documents/tenant-abc/photo.jpg");
    expect(ref).not.toBeNull();
    expect(ref!.bucketName).toBe("employee-documents");
    expect(ref!.objectPath).toBe("tenant-abc/photo.jpg");
  });

  it("invalid_reference when storage_path has only bucket", () => {
    const ref = parseAttachmentStorageRef("onlybucket");
    expect(ref).toBeNull();
  });

  it("unresolved when storage_path is null", () => {
    const ref = parseAttachmentStorageRef(null);
    expect(ref).toBeNull();
  });
});
