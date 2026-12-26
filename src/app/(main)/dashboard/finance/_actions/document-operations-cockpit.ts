"use server";

import { mapOperationsCockpitToViewModel } from "@/lib/documents/document-operations-cockpit-view-model";
import type { DocumentOperationsCockpitData, DocumentOperationsBuildContext } from "@/lib/documents/document-operations-cockpit-types";

export async function loadDocumentOperationsCockpitData(ctx: DocumentOperationsBuildContext): Promise<DocumentOperationsCockpitData> {
  return mapOperationsCockpitToViewModel(ctx);
}
