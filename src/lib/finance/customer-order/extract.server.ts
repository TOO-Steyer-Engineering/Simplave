import "server-only";

import { generateLocalCompletion, LocalLlmError } from "@/lib/ai/local-llm-client";
import { extractDocumentTextWithDocVlmFallback } from "@/lib/documents/document-text-cascade.server";

import { heuristicCustomerOrder, parseCustomerOrderModelOutput } from "./parse";
import type { ExtractedCustomerOrder } from "./types";

/**
 * Kundenbestellung lesen: Text aus PDF/Bild (pdfjs, Tesseract, bei Fotos Doc-VLM), dann das
 * lokale Textmodell für die Felder. Die Zuordnung zum Angebot macht `matchCustomerOrder`.
 */

const SUPPORTED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

const SYSTEM_PROMPT = `You are a precise document-extraction engine for an ERP system.
You read purchase orders (Bestellungen) that customers send to a supplier (mostly German, sometimes English).
Return ONLY one JSON object, no prose, no markdown. Never invent data; use null when a value is missing.`;

const USER_PROMPT = `Extract from this purchase order:
{
  "orderNumber": string | null,      // the customer's purchase order number (Bestellnummer / PO number / Bestell-Nr.)
  "orderDate": "YYYY-MM-DD" | null,  // date of the purchase order
  "currencyCode": "EUR" | ISO-4217 | null,
  "totalNet": number | null,         // total net amount of the order (without VAT)
  "lines": [                         // every ordered line, in document order
    {
      "position": string | null,     // line/position number on the order, e.g. "10"
      "articleNumber": string | null,// supplier or customer article / material number if shown
      "description": string,         // line text as written
      "quantity": number | null,
      "unit": string | null,
      "unitPrice": number | null,    // net price per unit
      "lineTotal": number | null     // net total of the line
    }
  ]
}
Numbers as plain JSON numbers with a dot as decimal separator. Respond with ONLY the JSON object.`;

export class CustomerOrderExtractionError extends Error {
  readonly code: "unsupported_type" | "empty_document" | "model_output_invalid";
  constructor(code: CustomerOrderExtractionError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

export async function extractCustomerOrder(
  buffer: Buffer,
  mimeType: string,
): Promise<{ order: ExtractedCustomerOrder; model: string; pages: number | null; text: string; aiError?: string }> {
  if (!SUPPORTED_MIME.has(mimeType)) {
    throw new CustomerOrderExtractionError("unsupported_type", `Nicht unterstützter Dateityp: ${mimeType}`);
  }
  const { text, method } = await extractDocumentTextWithDocVlmFallback(buffer, mimeType, {
    maxPdfTextPages: 8,
    maxPdfRenderPages: 3,
    renderDpi: 200,
  });
  if (!text.trim()) {
    throw new CustomerOrderExtractionError("empty_document", "Kein lesbarer Text in der Bestellung gefunden.");
  }
  let result: { text: string; model: string };
  try {
    result = await generateLocalCompletion({
      system: SYSTEM_PROMPT,
      prompt: `${USER_PROMPT}\n\nDocument text:\n"""\n${text.slice(0, 16_000)}\n"""`,
      temperature: 0,
      maxTokens: 3000,
    });
  } catch (err) {
    // KI aus oder nicht erreichbar: wenigstens Nummer und Datum per Textsuche.
    if (err instanceof LocalLlmError) {
      console.warn("[customer-order] KI nicht verfügbar, Textsuche", err.code, err.message);
      return { order: heuristicCustomerOrder(text), model: `text-search:${method}`, pages: null, text, aiError: err.code };
    }
    throw err;
  }
  let order: ExtractedCustomerOrder;
  try {
    order = parseCustomerOrderModelOutput(result.text);
  } catch {
    // Unbrauchbare Antwort: wie ohne KI weiter (Textsuche), statt abzubrechen.
    console.warn("[customer-order] KI-Antwort ohne gültiges JSON", result.text.slice(0, 300));
    return { order: heuristicCustomerOrder(text), model: `text-search:${method}`, pages: null, text, aiError: "model_output_invalid" };
  }
  // Fehlende Kopfdaten aus der Textsuche ergänzen.
  if (!order.orderNumber || !order.orderDate) {
    const fallback = heuristicCustomerOrder(text);
    order = { ...order, orderNumber: order.orderNumber ?? fallback.orderNumber, orderDate: order.orderDate ?? fallback.orderDate };
  }
  return { order, model: `${result.model}:${method}`, pages: null, text };
}
