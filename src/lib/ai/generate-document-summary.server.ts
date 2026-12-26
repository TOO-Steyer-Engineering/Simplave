import "server-only";

import { getTenantAiAssistMode, isAiDraftingEnabled } from "@/lib/ai/ai-assist-policy";
import { generateLocalCompletion, LocalLlmError } from "@/lib/ai/local-llm-client";
import { buildDocumentSummaryPrompt } from "@/lib/ai/prompts/document-summary";
import {
  extractDocumentText,
  type DocumentTextExtractMethod,
} from "@/lib/documents/document-text-extract.server";
import { ReceiptScanBinaryError } from "@/lib/finance/receipt-scan/receipt-scan-binary";
import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

const MAX_DOCUMENT_CHARS = 24_000;
const SUPPORTED_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

export type GenerateDocumentSummaryResult =
  | {
      ok: true;
      summary: string;
      model: string;
      extractMethod: DocumentTextExtractMethod;
      pageCount: number;
      truncated: boolean;
    }
  | { ok: false; error: string };

export async function generateDocumentSummaryFromBuffer(
  buffer: Buffer,
  mimeType: string,
  options?: { fileName?: string | null; userQuestion?: string | null },
): Promise<GenerateDocumentSummaryResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return { ok: false, error: "forbidden" };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const mode = await getTenantAiAssistMode(supabase, tenantId);
  if (!isAiDraftingEnabled(mode)) return { ok: false, error: "ai_disabled_for_tenant" };

  if (!SUPPORTED_MIME.has(mimeType)) {
    return { ok: false, error: "unsupported_type" };
  }

  let extracted;
  try {
    extracted = await extractDocumentText(buffer, mimeType);
  } catch (err) {
    if (err instanceof ReceiptScanBinaryError) {
      return { ok: false, error: err.code };
    }
    return { ok: false, error: "extract_failed" };
  }

  if (!extracted.text.trim()) {
    return { ok: false, error: "empty_document" };
  }

  const truncated = extracted.text.length > MAX_DOCUMENT_CHARS;
  const documentText = truncated
    ? `${extracted.text.slice(0, MAX_DOCUMENT_CHARS)}\n\n[… Dokument gekürzt …]`
    : extracted.text;

  const { system, prompt } = buildDocumentSummaryPrompt({
    documentText,
    fileName: options?.fileName,
    userQuestion: options?.userQuestion,
    extractMethod: extracted.method,
  });

  try {
    const result = await generateLocalCompletion({
      system,
      prompt,
      temperature: 0.2,
      maxTokens: 1800,
    });
    return {
      ok: true,
      summary: result.text.trim(),
      model: result.model,
      extractMethod: extracted.method,
      pageCount: extracted.pageCount,
      truncated,
    };
  } catch (err) {
    if (err instanceof LocalLlmError) {
      return { ok: false, error: err.code };
    }
    return { ok: false, error: "llm_failed" };
  }
}
