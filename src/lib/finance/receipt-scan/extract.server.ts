import "server-only";

import { generateLocalCompletion } from "@/lib/ai/local-llm-client";
import { extractDocumentTextWithDocVlmFallback } from "@/lib/documents/document-text-cascade.server";
import { extractJsonObject, normalizeExtracted } from "./parse";
import type { ExtractedReceipt } from "./types";

/**
 * KI-Belegscan: Cascade OCR-first, optional lightweight Doc-VLM (glm-ocr), dann Text-LLM.
 *
 * - Digitale PDFs / saubere Scans → pdfjs oder Tesseract → qwen2.5:3b
 * - Schwierige Fotos → glm-ocr (nur wenn OCR zu wenig Text liefert) → qwen2.5:3b
 */

const RECEIPT_TEXT_OPTS = {
  maxPdfTextPages: 5,
  maxPdfRenderPages: 2,
  renderDpi: 200,
};

const SYSTEM_PROMPT = `You are a precise document-extraction engine for an ERP system.
You read receipts and invoices (mostly German) and return ONLY a single JSON object, no prose, no markdown.
Every field is an object {"value": ..., "confidence": 0..1}. Use null values and confidence 0 when unsure. Never invent data.`;

function buildUserPrompt(): string {
  return `Extract the following fields from this receipt/invoice document:
{
  "documentKind": {"value": "expense" | "incoming_invoice" | "outgoing_invoice" | "other", "confidence": 0..1},
  "vendorName": {"value": string, "confidence": 0..1},
  "vendorStreet": {"value": string, "confidence": 0..1},
  "vendorCity": {"value": string, "confidence": 0..1},
  "vendorCountry": {"value": string, "confidence": 0..1},
  "creditCardLast4": {"value": string, "confidence": 0..1},
  "documentNumber": {"value": string, "confidence": 0..1},
  "documentDate": {"value": "YYYY-MM-DD", "confidence": 0..1},
  "currencyCode": {"value": "EUR" | ISO-4217, "confidence": 0..1},
  "totalGross": {"value": number, "confidence": 0..1},
  "totalNet": {"value": number, "confidence": 0..1},
  "vatAmount": {"value": number, "confidence": 0..1},
  "category": {"value": "travel"|"material"|"office"|"software"|"other", "confidence": 0..1},
  "notes": string | null
}
Respond with ONLY the JSON object.`;
}

export type ExtractionResult = {
  extracted: ExtractedReceipt;
  model: string;
};

const SUPPORTED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

export class ReceiptScanExtractionError extends Error {
  readonly code: "unsupported_type" | "pdf_render_failed" | "model_output_invalid" | "llm" | "empty_document";
  constructor(code: ReceiptScanExtractionError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

export async function extractReceipt(
  buffer: Buffer,
  mimeType: string,
): Promise<ExtractionResult> {
  if (!SUPPORTED_MIME.has(mimeType)) {
    throw new ReceiptScanExtractionError(
      "unsupported_type",
      `Nicht unterstützter Dateityp: ${mimeType}`,
    );
  }

  const { text, method } = await extractDocumentTextWithDocVlmFallback(
    buffer,
    mimeType,
    RECEIPT_TEXT_OPTS,
  );
  if (!text.trim()) {
    throw new ReceiptScanExtractionError(
      "empty_document",
      "Kein lesbarer Text im Beleg gefunden.",
    );
  }

  const result = await generateLocalCompletion({
    system: SYSTEM_PROMPT,
    prompt: `${buildUserPrompt()}\n\nDocument text:\n"""\n${text.slice(0, 12_000)}\n"""`,
    temperature: 0,
    maxTokens: 1500,
  });

  const modelLabel = method === "doc_vlm" ? `${result.model}+doc-vlm` : `${result.model}:${method}`;
  return { extracted: parseModelOutput(result.text), model: modelLabel };
}

function parseModelOutput(text: string): ExtractedReceipt {
  try {
    return normalizeExtracted(extractJsonObject(text));
  } catch {
    throw new ReceiptScanExtractionError(
      "model_output_invalid",
      "Das Modell lieferte kein auswertbares JSON.",
    );
  }
}

/** Re-export für Belegscan-Tests und Legacy-Importe. */
export { extractPdfText } from "@/lib/documents/document-text-extract.server";
