"use server";

import { buildDocumentWorkQueue, summarizeDocumentInbox } from "@/lib/documents/document-work-queue";
import type { DocumentInboxSummary, DocumentWorkQueueBuildContext } from "@/lib/documents/document-work-queue-types";

export async function loadDocumentWorkQueueSummary(
  contexts: DocumentWorkQueueBuildContext[]
): Promise<DocumentInboxSummary> {
  const workItems = buildDocumentWorkQueue(contexts);
  return summarizeDocumentInbox(workItems);
}
