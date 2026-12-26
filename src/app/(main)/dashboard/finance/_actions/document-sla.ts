"use server";

import { buildDocumentSlaEvaluation } from "@/lib/documents/document-sla-calculator";
import type { DocumentSlaEvaluation, DocumentSlaBuildContext } from "@/lib/documents/document-sla-types";

export async function loadDocumentSlaSummary(ctx: DocumentSlaBuildContext): Promise<DocumentSlaEvaluation> {
  return buildDocumentSlaEvaluation(ctx);
}
