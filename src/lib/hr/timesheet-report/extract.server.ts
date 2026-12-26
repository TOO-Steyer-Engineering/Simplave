import "server-only";

import { generateLocalCompletion, LocalLlmError } from "@/lib/ai/local-llm-client";
import { extractDocumentTextWithDocVlmFallback } from "@/lib/documents/document-text-cascade.server";

import { heuristicTimesheetRows, parseTimesheetModelOutput, type ExtractedTimesheetReport } from "./parse";

/**
 * Stundenbericht von Fremdpersonal lesen: Text aus PDF/Foto (pdfjs, Tesseract, bei Fotos
 * Doc-VLM), dann das lokale Textmodell für die Tageszeilen. Ohne KI: Textsuche.
 */

const SUPPORTED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

const SYSTEM_PROMPT = `You are a precise document-extraction engine for an ERP system.
You read timesheets (Stundenberichte / Stundenzettel / Rapporte) of construction workers, mostly German.
Return ONLY one JSON object, no prose, no markdown. Never invent data; use null when a value is missing.`;

const USER_PROMPT = `Extract from this timesheet:
{
  "personName": string | null,   // name of the worker the sheet belongs to
  "rows": [                      // one entry per worked day, in document order; skip sum/total lines
    {
      "date": "YYYY-MM-DD" | "DD.MM.YYYY" | "DD.MM.",
      "start": "HH:MM" | null,     // Beginn / von
      "end": "HH:MM" | null,       // Ende / bis
      "breakMinutes": number | null, // Pause in minutes
      "hours": number | null,      // worked hours of the day (Stunden), decimal with a dot
      "note": string | null        // activity / Tätigkeit if written
    }
  ]
}
Respond with ONLY the JSON object.`;

export class TimesheetReportExtractionError extends Error {
  readonly code: "unsupported_type" | "empty_document";
  constructor(code: TimesheetReportExtractionError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

export async function extractTimesheetReport(
  buffer: Buffer,
  mimeType: string,
): Promise<{ report: ExtractedTimesheetReport; model: string; aiError?: string }> {
  if (!SUPPORTED_MIME.has(mimeType)) {
    throw new TimesheetReportExtractionError("unsupported_type", `Nicht unterstützter Dateityp: ${mimeType}`);
  }
  const { text, method } = await extractDocumentTextWithDocVlmFallback(buffer, mimeType, {
    maxPdfTextPages: 6,
    maxPdfRenderPages: 3,
    renderDpi: 200,
  });
  if (!text.trim()) {
    throw new TimesheetReportExtractionError("empty_document", "Kein lesbarer Text im Stundenbericht gefunden.");
  }
  const year = new Date().getFullYear();
  let result: { text: string; model: string };
  try {
    result = await generateLocalCompletion({
      system: SYSTEM_PROMPT,
      prompt: `${USER_PROMPT}\n\nDocument text:\n"""\n${text.slice(0, 16_000)}\n"""`,
      temperature: 0,
      maxTokens: 3000,
    });
  } catch (err) {
    if (err instanceof LocalLlmError) {
      console.warn("[timesheet-report] KI nicht verfügbar, Textsuche", err.code, err.message);
      return { report: heuristicTimesheetRows(text, year), model: `text-search:${method}`, aiError: err.code };
    }
    throw err;
  }
  try {
    const report = parseTimesheetModelOutput(result.text, year);
    if (report.rows.length === 0) {
      const fallback = heuristicTimesheetRows(text, year);
      if (fallback.rows.length > 0) return { report: { ...fallback, personName: report.personName }, model: `text-search:${method}` };
    }
    return { report, model: `${result.model}:${method}` };
  } catch {
    console.warn("[timesheet-report] KI-Antwort ohne gültiges JSON", result.text.slice(0, 300));
    return { report: heuristicTimesheetRows(text, year), model: `text-search:${method}`, aiError: "model_output_invalid" };
  }
}
