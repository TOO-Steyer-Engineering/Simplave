import "server-only";

import { renderPdfPageImages } from "@/lib/documents/document-text-extract.server";

const RECEIPT_RENDER_OPTIONS = {
  maxPdfRenderPages: 2,
  renderDpi: 200,
};

/** Poppler-Rendering für Belegscan (max. 2 Seiten, 200 dpi). */
export async function renderPdfPages(buffer: Buffer): Promise<Buffer[]> {
  return renderPdfPageImages(buffer, RECEIPT_RENDER_OPTIONS);
}
