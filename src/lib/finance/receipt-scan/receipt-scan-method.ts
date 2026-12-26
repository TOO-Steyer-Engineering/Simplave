import type { ReceiptExtractionMethod } from "./types";

export type { ReceiptExtractionMethod };

const METHODS = new Set<ReceiptExtractionMethod>(["ai", "ocr", "manual"]);

export function parseReceiptScanMethod(raw: unknown): ReceiptExtractionMethod | null {
  if (typeof raw !== "string") return null;
  return METHODS.has(raw as ReceiptExtractionMethod) ? (raw as ReceiptExtractionMethod) : null;
}

export function resolveReceiptScanRetryMethod(
  stored: string | null | undefined,
  override?: ReceiptExtractionMethod | null,
): "ai" | "ocr" {
  if (override === "ai" || override === "ocr") return override;
  if (stored === "ocr") return "ocr";
  return "ai";
}

export type ReceiptScanReviewPreviewKind = "image" | "pdf" | "file" | "upload";

/** Prüfung links: Bild, PDF, Dateiname oder Upload-Slot (Manuell ohne Datei). */
export function receiptScanReviewPreviewKind(scan: {
  mimeType: string | null;
  previewUrl?: string | null;
}): ReceiptScanReviewPreviewKind {
  if (!scan.mimeType) return "upload";
  if (scan.mimeType.startsWith("image/")) return "image";
  if (scan.mimeType === "application/pdf") return "pdf";
  return "file";
}

export function receiptScanInlinePreviewPath(scanId: string): string {
  return `/api/finance/receipt-scan/${scanId}/preview`;
}
