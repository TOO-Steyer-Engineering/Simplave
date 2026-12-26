import { describe, it, expect } from "vitest";
import {
  isSystemGenerated,
  isUserUpload,
  isExternalReference,
  getAttachmentStorageBucket,
  validateAttachmentContext,
  validateUploadFile,
  type DocumentAttachment,
  type AttachmentContext,
} from "./document-attachment";

const makeAttachment = (overrides: Partial<DocumentAttachment> = {}): DocumentAttachment => ({
  id: "a1",
  fileId: "f1",
  source: "user_upload",
  context: { module: "finance", entityType: "invoice", entityId: "inv-1" },
  title: "Test",
  mimeType: "application/pdf",
  sizeBytes: 1024,
  externalUrl: null,
  createdAt: new Date().toISOString(),
  ...overrides,
});

describe("source classification", () => {
  it("identifies system generated", () => {
    expect(isSystemGenerated(makeAttachment({ source: "system_generated" }))).toBe(true);
    expect(isUserUpload(makeAttachment({ source: "system_generated" }))).toBe(false);
  });
  it("identifies user upload", () => {
    expect(isUserUpload(makeAttachment({ source: "user_upload" }))).toBe(true);
  });
  it("identifies external reference", () => {
    expect(isExternalReference(makeAttachment({ source: "external_reference" }))).toBe(true);
  });
});

describe("getAttachmentStorageBucket", () => {
  it("returns employee-documents for HR employee docs", () => {
    const ctx: AttachmentContext = { module: "hr", entityType: "employee_document", entityId: "e1" };
    expect(getAttachmentStorageBucket(ctx)).toBe("employee-documents");
  });
  it("returns qualification-documents for HR qualifications", () => {
    const ctx: AttachmentContext = { module: "hr", entityType: "qualification", entityId: "q1" };
    expect(getAttachmentStorageBucket(ctx)).toBe("qualification-documents");
  });
  it("returns project-documents for Projects", () => {
    const ctx: AttachmentContext = { module: "projects", entityType: "project_document", entityId: "p1" };
    expect(getAttachmentStorageBucket(ctx)).toBe("project-documents");
  });
  it("returns finance-documents for Finance", () => {
    const ctx: AttachmentContext = { module: "finance", entityType: "invoice", entityId: "i1" };
    expect(getAttachmentStorageBucket(ctx)).toBe("finance-documents");
  });
});

describe("validateAttachmentContext", () => {
  it("validates valid context", () => {
    const ctx: AttachmentContext = { module: "finance", entityType: "invoice", entityId: "i1" };
    expect(validateAttachmentContext(ctx).valid).toBe(true);
  });
  it("rejects empty entity ID", () => {
    const ctx: AttachmentContext = { module: "finance", entityType: "invoice", entityId: "" };
    expect(validateAttachmentContext(ctx).reason).toBe("missing_entity_id");
  });
});

describe("validateUploadFile", () => {
  it("allows PDF", () => {
    expect(validateUploadFile("application/pdf", 1024).valid).toBe(true);
  });
  it("rejects unsupported type", () => {
    expect(validateUploadFile("application/zip", 1024).reason).toBe("unsupported_mime_type");
  });
  it("rejects too large", () => {
    expect(validateUploadFile("application/pdf", 20 * 1024 * 1024).reason).toBe("file_too_large");
  });
});
