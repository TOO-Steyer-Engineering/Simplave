import { createClient } from "@/lib/database/server";
import {
  DEFAULT_LETTERHEAD_HTML_TEMPLATE,
  isLetterheadMode,
  type LetterheadMode,
} from "@/lib/company/letterhead-types";
import type { ResolvedLetterheadProfile } from "@/lib/company/letterhead-profile-types";

const BUCKET = "company-branding";

type BrandingLetterheadRow = {
  letterhead_mode: string | null;
  use_letterhead_pdf: boolean | null;
  letterhead_pdf_file_id: string | null;
  letterhead_word_file_id: string | null;
  letterhead_html_template: string | null;
};

async function signedUrlForFile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  fileId: string | null,
): Promise<string | null> {
  if (!fileId) return null;
  const { data: file } = await supabase
    .schema("core")
    .from("files")
    .select("storage_path")
    .eq("id", fileId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!file?.storage_path) return null;
  const { data: signed } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(file.storage_path, 3600);
  return signed?.signedUrl ?? null;
}

export async function resolveDocumentTypeIdByCode(
  tenantId: string,
  code: string,
): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .schema("templates_core")
    .from("template_document_types")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("code", code)
    .eq("is_active", true)
    .maybeSingle();
  return (data?.id as string) ?? null;
}

/** Finanzbelege, die ohne eigenes Briefpapier das des Angebots übernehmen (nicht HR-Briefe). */
const FINANCE_FALLBACK_TO_QUOTE = new Set([
  "order",
  "invoice",
  "credit_note",
  "dunning",
  "delivery_note",
  "proforma_invoice",
  "payment_confirmation",
]);

export async function resolveLetterheadProfile(input: {
  tenantId: string;
  documentTypeId?: string | null;
  documentTypeCode?: string | null;
}): Promise<ResolvedLetterheadProfile> {
  const supabase = await createClient();
  const { tenantId } = input;

  let documentTypeId = input.documentTypeId ?? null;
  if (!documentTypeId && input.documentTypeCode) {
    documentTypeId = await resolveDocumentTypeIdByCode(tenantId, input.documentTypeCode);
  }

  const { data: branding } = await supabase
    .schema("core")
    .from("company_branding")
    .select(
      "letterhead_mode, use_letterhead_pdf, letterhead_pdf_file_id, letterhead_word_file_id, letterhead_html_template",
    )
    .eq("tenant_id", tenantId)
    .maybeSingle();

  const format: LetterheadMode = isLetterheadMode(branding?.letterhead_mode)
    ? branding.letterhead_mode
    : "pdf";
  const useLetterhead = branding?.use_letterhead_pdf ?? false;
  const brandingRow = branding as BrandingLetterheadRow | null;

  const empty: ResolvedLetterheadProfile = {
    source: "none",
    format,
    useLetterhead,
    pdfUrl: null,
    wordUrl: null,
    htmlTemplate: null,
    fileId: null,
  };

  // HTML-Briefpapier ist die Dokumenthülle, kein PDF-Hintergrund.
  // Der Schalter „als Hintergrund verwenden“ gilt nur für PDF und Word.
  if (!useLetterhead && format !== "html") return empty;

  // Belegarten ohne eigenes Briefpapier (AB, Rechnung, Gutschrift …) nehmen das des Angebots,
  // damit alle Belege gleich aussehen; erst danach gilt das allgemeine Briefpapier.
  const typeIds: string[] = [];
  if (documentTypeId) typeIds.push(documentTypeId);
  if (input.documentTypeCode && FINANCE_FALLBACK_TO_QUOTE.has(input.documentTypeCode)) {
    const quoteTypeId = await resolveDocumentTypeIdByCode(tenantId, "quote");
    if (quoteTypeId && quoteTypeId !== documentTypeId) typeIds.push(quoteTypeId);
  }

  for (const typeId of typeIds) {
    const { data: profile } = await supabase
      .schema("core")
      .from("document_letterhead_profiles")
      .select("file_id, html_template, source_format")
      .eq("tenant_id", tenantId)
      .eq("document_type_id", typeId)
      .eq("source_format", format)
      .maybeSingle();

    if (profile) {
      const fileId = profile.file_id as string | null;
      const htmlTemplate = (profile.html_template as string | null)?.trim() || null;
      if (fileId || htmlTemplate) {
        return {
          source: "profile",
          format,
          useLetterhead,
          pdfUrl: format === "pdf" ? await signedUrlForFile(supabase, tenantId, fileId) : null,
          wordUrl: format === "word" ? await signedUrlForFile(supabase, tenantId, fileId) : null,
          htmlTemplate: format === "html" ? htmlTemplate : null,
          fileId,
        };
      }
    }
  }

  if (!brandingRow) return empty;

  const globalFileId =
    format === "pdf"
      ? brandingRow.letterhead_pdf_file_id
      : format === "word"
        ? brandingRow.letterhead_word_file_id
        : null;
  const storedHtml = brandingRow.letterhead_html_template?.trim() || null;
  const globalHtml =
    format === "html"
      ? storedHtml || (useLetterhead ? DEFAULT_LETTERHEAD_HTML_TEMPLATE : null)
      : null;

  if (globalFileId || (format === "html" && globalHtml)) {
    return {
      source: "global",
      format,
      useLetterhead,
      pdfUrl:
        format === "pdf"
          ? await signedUrlForFile(supabase, tenantId, globalFileId)
          : null,
      wordUrl:
        format === "word"
          ? await signedUrlForFile(supabase, tenantId, globalFileId)
          : null,
      htmlTemplate: format === "html" ? globalHtml : null,
      fileId: globalFileId,
    };
  }

  return empty;
}
