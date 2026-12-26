import "server-only";

import { ocrImageBuffer, renderPdfPageImages } from "@/lib/documents/document-text-extract.server";
import { ReceiptScanExtractionError } from "./extract.server";
import { parseOcrText } from "./ocr-parse";
import type { ExtractedReceipt } from "./types";

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const RECEIPT_OCR_OPTIONS = {
  maxPdfTextPages: 2,
  maxPdfRenderPages: 2,
  renderDpi: 200,
};

export async function extractReceiptOcr(
  buffer: Buffer,
  mimeType: string,
): Promise<{ extracted: ExtractedReceipt; model: "ocr-tesseract" }> {
  let text = "";
  if (IMAGE_MIME_TYPES.has(mimeType)) {
    text = await ocrImageBuffer(buffer, mimeType);
  } else if (mimeType === "application/pdf") {
    const pages = await renderPdfPageImages(buffer, RECEIPT_OCR_OPTIONS);
    const parts: string[] = [];
    for (const page of pages) {
      parts.push(await ocrImageBuffer(page, "image/jpeg"));
    }
    text = parts.join("\n");
  } else {
    throw new ReceiptScanExtractionError(
      "unsupported_type",
      `Nicht unterstützter Dateityp: ${mimeType}`,
    );
  }

  return { extracted: parseOcrText(text), model: "ocr-tesseract" };
}
