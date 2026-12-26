import { describe, it, expect } from "vitest";
import { buildAttachmentStorageTarget } from "../attachment-storage-actions";

describe("buildAttachmentStorageTarget", () => {
  it("builds a tenant-scoped path", () => {
    const result = buildAttachmentStorageTarget(
      "tenant-abc", "payment_confirmation", "doc-123", "invoice.pdf"
    );
    expect(result.bucket).toBe("finance-documents");
    expect(result.objectPath).toContain("tenant-abc");
    expect(result.objectPath).toContain("payment_confirmation");
    expect(result.objectPath).toContain("doc-123");
    expect(result.objectPath).toContain("invoice.pdf");
  });

  it("sanitizes special characters in filename", () => {
    const result = buildAttachmentStorageTarget(
      "t1", "receipt", "d1", "file name (1).pdf"
    );
    expect(result.objectPath).not.toContain(" ");
    expect(result.objectPath).not.toContain("(");
    expect(result.objectPath).not.toContain(")");
  });

  it("produces unique paths for same inputs", () => {
    const a = buildAttachmentStorageTarget("t1", "receipt", "d1", "file.pdf");
    const b = buildAttachmentStorageTarget("t1", "receipt", "d1", "file.pdf");
    expect(a.objectPath).not.toBe(b.objectPath);
  });

  it("always uses finance-documents bucket", () => {
    const types = ["payment_confirmation", "receipt", "expense_receipt", "dunning", "delivery_note", "proforma_invoice"];
    for (const t of types) {
      expect(buildAttachmentStorageTarget("t1", t, "d1", "f.pdf").bucket).toBe("finance-documents");
    }
  });
});
