"use server";

import { buildDocumentResponsibilities, buildDocumentAssignmentSummary } from "@/lib/documents/document-assignment-resolver";
import type { DocumentAssignmentSummary, ResponsibilityBuildContext } from "@/lib/documents/document-responsibility-types";

export async function loadDocumentResponsibilitySummary(
  ctx: ResponsibilityBuildContext
): Promise<DocumentAssignmentSummary> {
  const responsibilities = buildDocumentResponsibilities(ctx);
  return buildDocumentAssignmentSummary(responsibilities);
}
