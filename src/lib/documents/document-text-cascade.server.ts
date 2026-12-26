import "server-only";

import { generateLocalVisionCompletion, LocalLlmError } from "@/lib/ai/local-llm-client";
import { choosePdfExtractionMode } from "@/lib/finance/receipt-scan/pdf-extract-mode";
import { renderPdfPages } from "@/lib/finance/receipt-scan/pdf-render.server";
import {
  extractDocumentText,
  ocrImageBuffer,
  type DocumentTextExtractMethod,
  type DocumentTextExtractOptions,
} from "@/lib/documents/document-text-extract.server";

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const DOC_VLM_TRANSCRIBE_PROMPT =
  "Transcribe all visible text from this document image verbatim. Preserve line breaks. Include amounts, dates, and vendor names.";

export type DocumentTextCascadeMethod = DocumentTextExtractMethod | "doc_vlm";

export type DocumentTextCascadeResult = {
  text: string;
  method: DocumentTextCascadeMethod;
  pageCount: number;
};

function imageDataUrl(buffer: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

async function transcribeImagesViaDocVlm(
  imageDataUrls: string[],
): Promise<{ text: string; model: string }> {
  const result = await generateLocalVisionCompletion({
    system:
      "You are a document OCR engine. Output only the transcribed text from the image(s). No commentary.",
    prompt: DOC_VLM_TRANSCRIBE_PROMPT,
    imageDataUrls,
    temperature: 0,
    maxTokens: 2500,
  });
  return { text: result.text.trim(), model: result.model };
}

/**
 * OCR-first mit optionalem lightweight-Dokument-VLM (z. B. glm-ocr) als Fallback.
 * Für 16-GB-Universalprofil: Tesseract/pdfjs zuerst, VLM nur bei wenig Text.
 */
export async function extractDocumentTextWithDocVlmFallback(
  buffer: Buffer,
  mimeType: string,
  options?: DocumentTextExtractOptions,
): Promise<DocumentTextCascadeResult> {
  const base = await extractDocumentText(buffer, mimeType, options);
  if (choosePdfExtractionMode(base.text) === "text") {
    return base;
  }

  try {
    if (IMAGE_MIME_TYPES.has(mimeType)) {
      const vlm = await transcribeImagesViaDocVlm([imageDataUrl(buffer, mimeType)]);
      if (choosePdfExtractionMode(vlm.text) === "text") {
        return { text: vlm.text, method: "doc_vlm", pageCount: 1 };
      }
      return base.text.trim() ? base : { text: vlm.text, method: "doc_vlm", pageCount: 1 };
    }

    if (mimeType === "application/pdf") {
      const pages = await renderPdfPages(buffer);
      const dataUrls = pages.map((page) => imageDataUrl(page, "image/jpeg"));
      const vlm = await transcribeImagesViaDocVlm(dataUrls);
      if (choosePdfExtractionMode(vlm.text) === "text") {
        return { text: vlm.text, method: "doc_vlm", pageCount: pages.length };
      }
      return base.text.trim()
        ? { ...base, method: base.method }
        : { text: vlm.text, method: "doc_vlm", pageCount: pages.length };
    }
  } catch (err) {
    if (base.text.trim()) return base;
    if (err instanceof LocalLlmError && err.code === "no_vision_model") {
      return base;
    }
    throw err;
  }

  return base;
}

/** Schnelle OCR-only-Vorschau für Scene-Heuristiken (kein VLM). */
export async function ocrImageTextForHeuristics(
  buffer: Buffer,
  mimeType: string,
): Promise<string> {
  if (!IMAGE_MIME_TYPES.has(mimeType)) return "";
  try {
    return await ocrImageBuffer(buffer, mimeType);
  } catch {
    return "";
  }
}
