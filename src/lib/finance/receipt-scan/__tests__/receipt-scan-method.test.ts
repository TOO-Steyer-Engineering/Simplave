import { describe, expect, it } from "vitest";
import { parseReceiptScanMethod, resolveReceiptScanRetryMethod, receiptScanReviewPreviewKind, receiptScanInlinePreviewPath } from "../receipt-scan-method";

describe("parseReceiptScanMethod", () => {
  it("akzeptiert ai, ocr und manual", () => {
    expect(parseReceiptScanMethod("ai")).toBe("ai");
    expect(parseReceiptScanMethod("ocr")).toBe("ocr");
    expect(parseReceiptScanMethod("manual")).toBe("manual");
  });

  it("lehnt Unbekanntes ab", () => {
    expect(parseReceiptScanMethod("extract")).toBeNull();
    expect(parseReceiptScanMethod(true)).toBeNull();
    expect(parseReceiptScanMethod(null)).toBeNull();
  });
});

describe("resolveReceiptScanRetryMethod", () => {
  it("nimmt den Override", () => {
    expect(resolveReceiptScanRetryMethod("ocr", "ai")).toBe("ai");
    expect(resolveReceiptScanRetryMethod("ai", "ocr")).toBe("ocr");
  });

  it("fällt auf gespeicherte OCR-Methode", () => {
    expect(resolveReceiptScanRetryMethod("ocr")).toBe("ocr");
  });

  it("fällt sonst auf KI (inkl. null und manual)", () => {
    expect(resolveReceiptScanRetryMethod(null)).toBe("ai");
    expect(resolveReceiptScanRetryMethod("manual")).toBe("ai");
    expect(resolveReceiptScanRetryMethod("ai")).toBe("ai");
  });
});

describe("receiptScanReviewPreviewKind", () => {
  it("zeigt Upload, wenn noch keine Datei am Scan hängt", () => {
    expect(receiptScanReviewPreviewKind({ mimeType: null })).toBe("upload");
  });

  it("zeigt das Bild bei Bild-MIME", () => {
    expect(receiptScanReviewPreviewKind({ mimeType: "image/jpeg" })).toBe("image");
  });

  it("zeigt die PDF-Vorschau bei application/pdf", () => {
    expect(receiptScanReviewPreviewKind({ mimeType: "application/pdf" })).toBe("pdf");
  });
});

describe("receiptScanInlinePreviewPath", () => {
  it("zeigt auf die Preview-API", () => {
    expect(receiptScanInlinePreviewPath("scan-1")).toBe("/api/finance/receipt-scan/scan-1/preview");
  });
});
