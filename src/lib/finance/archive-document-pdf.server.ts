import "server-only";

import { renderFinanceDocumentPdf } from "@/lib/finance/finance-document-pdf.server";
import { mirrorAttachmentToCase } from "@/lib/files/entity-folders.server";

/**
 * PDF eines versendeten Belegs (Angebot, AB, Rechnung) in den Vorgangsordner der Dateiablage
 * legen; der Ordner wird dabei angelegt. Fehler werden geschluckt: der Versand gilt trotzdem.
 */
export async function archiveFinanceDocumentPdf(kind: string, documentId: string): Promise<boolean> {
  if (kind !== "offer" && kind !== "order" && kind !== "invoice") return false;
  try {
    const pdf = await renderFinanceDocumentPdf(kind, documentId);
    if (!pdf) return false;
    return await mirrorAttachmentToCase({
      documentType: kind,
      documentId,
      fileName: pdf.fileName,
      bytes: pdf.bytes,
      contentType: "application/pdf",
    });
  } catch (error) {
    console.warn("[files] Beleg-PDF nicht abgelegt", kind, error instanceof Error ? error.message : error);
    return false;
  }
}
