import type { createClient } from "@/lib/database/server";
import type {
  ExtractedReceipt,
  ReceiptExtractionMethod,
  ReceiptScanStatus,
  ScanAnswers,
  ScanMatches,
  ScanQuestion,
  ScanResolved,
} from "@/lib/finance/receipt-scan/types";

export type ReceiptScanListItem = {
  id: string;
  status: ReceiptScanStatus;
  fileName: string | null;
  mimeType: string | null;
  createdAt: string;
  createdBy: string | null;
  errorMessage: string | null;
  expenseReceiptId: string | null;
  extracted: ExtractedReceipt | null;
  /** Offene Rückfragen (geschlossene Zuordnungen sind in answers/resolved). */
  questions: ScanQuestion[];
  /** Kandidaten für Zuordnung — bleiben auch nach beantworteten Fragen erhalten. */
  matches: ScanMatches | null;
  answers: ScanAnswers;
  resolved: ScanResolved | null;
  previewUrl: string | null;
  extractionMethod: ReceiptExtractionMethod | null;
};

type QuestionsPayload = { list: ScanQuestion[]; matches?: ScanMatches };

export function parseQuestionsPayload(raw: unknown): { list: ScanQuestion[]; matches: ScanMatches | null } {
  if (Array.isArray(raw)) {
    return { list: raw as ScanQuestion[], matches: null };
  }
  if (!raw || typeof raw !== "object") {
    return { list: [], matches: null };
  }
  const payload = raw as QuestionsPayload;
  if (Array.isArray(payload.list)) {
    return { list: payload.list, matches: payload.matches ?? null };
  }
  return { list: [], matches: null };
}

type DbScanRow = {
  id: string;
  status: string;
  file_name: string | null;
  mime_type: string | null;
  created_at: string;
  created_by: string | null;
  error_message: string | null;
  expense_receipt_id: string | null;
  extracted: unknown;
  questions: unknown;
  answers: unknown;
  resolved: unknown;
  file_id: string | null;
  extraction_method?: string | null;
};

export async function mapReceiptScanRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: DbScanRow[],
  options?: { resolvePreviews?: boolean },
): Promise<ReceiptScanListItem[]> {
  const resolvePreviews = options?.resolvePreviews === true;

  return rows.map((row) => {
    const previewUrl =
      resolvePreviews && row.file_id && (row.mime_type?.startsWith("image/") || row.mime_type === "application/pdf")
        ? `/api/finance/receipt-scan/${row.id}/preview`
        : null;
    const { list, matches } = parseQuestionsPayload(row.questions);
    return {
      id: row.id,
      status: row.status as ReceiptScanStatus,
      fileName: row.file_name,
      mimeType: row.mime_type,
      createdAt: row.created_at,
      createdBy: row.created_by,
      errorMessage: row.error_message,
      expenseReceiptId: row.expense_receipt_id,
      extracted: (row.extracted as ExtractedReceipt | null) ?? null,
      questions: list,
      matches,
      answers: ((row.answers as ScanAnswers) ?? {}) as ScanAnswers,
      resolved: (row.resolved as ScanResolved | null) ?? null,
      previewUrl,
      extractionMethod: parseExtractionMethod(row.extraction_method),
    };
  });
}

export const RECEIPT_SCAN_LIST_SELECT =
  "id, status, file_name, mime_type, created_at, created_by, error_message, expense_receipt_id, extracted, questions, answers, resolved, file_id, extraction_method";

function parseExtractionMethod(raw: string | null | undefined): ReceiptExtractionMethod | null {
  if (raw === "ai" || raw === "ocr" || raw === "manual") return raw;
  return null;
}
