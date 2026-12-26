import "server-only";

import { ocrImageTextForHeuristics } from "@/lib/documents/document-text-cascade.server";
import type { ReceiptSceneKind } from "./scene-hint";

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const RECEIPT_HINT =
  /\b(summe|gesamt|rechnung|beleg|quittung|mwst|ust|eur|€|total|invoice|receipt|kasse|bar)\b/iu;
const SCREENSHOT_HINT = /\b(screenshot|bildschirm|screen|whatsapp|telegram|instagram)\b/iu;

function normalizeSceneFromOcr(text: string): ReceiptSceneKind {
  const trimmed = text.trim();
  if (trimmed.length < 8) return "blank";
  if (RECEIPT_HINT.test(trimmed)) return "receipt";
  if (SCREENSHOT_HINT.test(trimmed)) return "screenshot";
  const digitCount = (trimmed.match(/\d/gu) ?? []).length;
  if (digitCount < 2 && trimmed.length < 80) return "other";
  if (digitCount >= 2 && !RECEIPT_HINT.test(trimmed)) return "other";
  return "receipt";
}

/** Leichte Bildklassifikation bei Fehlschlag — OCR-Heuristik, kein VLM (16-GB-tauglich). */
export async function classifyReceiptImageScene(
  buffer: Buffer,
  mimeType: string,
): Promise<ReceiptSceneKind | null> {
  if (!IMAGE_MIME_TYPES.has(mimeType)) return null;
  try {
    const text = await ocrImageTextForHeuristics(buffer, mimeType);
    return normalizeSceneFromOcr(text);
  } catch {
    return null;
  }
}
