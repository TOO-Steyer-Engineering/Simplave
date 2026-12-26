"use server";

import { generateDocumentSummaryFromBuffer } from "@/lib/ai/generate-document-summary.server";
import { checkDocumentExtractBinaries } from "@/lib/documents/document-text-extract.server";
import { getAiRuntimeConfig } from "@/lib/ai/ai-config";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export type DocumentSummarizeBootstrap = {
  ok: true;
  aiEnabled: boolean;
  ocrReady: boolean;
};

export async function getDocumentSummarizeBootstrapAction(): Promise<
  DocumentSummarizeBootstrap | { ok: false; error: string }
> {
  const config = await getAiRuntimeConfig();
  const binaries = await checkDocumentExtractBinaries();
  return {
    ok: true,
    aiEnabled: config.enabled,
    ocrReady: binaries.tesseract && binaries.poppler,
  };
}

export async function summarizeUploadedDocumentAction(formData: FormData) {
  const file = formData.get("file");
  const userQuestion =
    typeof formData.get("question") === "string"
      ? (formData.get("question") as string).trim()
      : "";

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false as const, error: "file_required" };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false as const, error: "file_too_large" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  return generateDocumentSummaryFromBuffer(buffer, file.type || "application/octet-stream", {
    fileName: file.name,
    userQuestion: userQuestion || null,
  });
}
