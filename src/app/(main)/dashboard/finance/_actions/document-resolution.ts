"use server";

import { buildDocumentResolutionSummary } from "@/lib/documents/document-resolution-summary";
import type { DocumentResolutionSummary, ResolutionBuildContext } from "@/lib/documents/document-resolution-types";

export async function loadDocumentResolutionSummary(
  ctx: ResolutionBuildContext
): Promise<DocumentResolutionSummary> {
  return buildDocumentResolutionSummary(ctx);
}
