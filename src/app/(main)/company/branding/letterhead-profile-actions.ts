"use server";

import { createClient } from "@/lib/database/server";
import { getCurrentTenantId } from "@/lib/server/request-context";
import { revalidatePath } from "next/cache";
import type { ErrorCode } from "@/lib/errors/codes";
import { isLetterheadMode, type LetterheadMode } from "@/lib/company/letterhead-types";
import { STANDARD_DOCUMENT_TYPE_SEED } from "@/lib/company/document-type-catalog";
import type {
  LetterheadDocumentTypeRow,
  LetterheadProfileRow,
} from "@/lib/company/letterhead-profile-types";
import { getBrandingAssetUrl } from "./actions";
import { renderLetterheadSettingsPreview } from "@/lib/company/letterhead-html-preview.server";

const BUCKET = "company-branding";
const PDF_MIME = ["application/pdf"];
const PDF_MAX = 10 * 1024 * 1024;
const WORD_MIME = [
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const WORD_MAX = 10 * 1024 * 1024;
const LETTERHEAD_HTML_MAX = 256 * 1024;

export async function previewLetterheadHtml(
  html: string,
): Promise<{ ok: true; html: string } | { ok: false; error_code: ErrorCode }> {
  if (html.trim().length > LETTERHEAD_HTML_MAX) return { ok: false, error_code: "FILE_TOO_LARGE" };
  const rendered = await renderLetterheadSettingsPreview(html);
  if (!rendered) return { ok: false, error_code: "UNAUTHENTICATED" };
  return { ok: true, html: rendered };
}

async function getTenantId(): Promise<string | null> {
  return getCurrentTenantId();
}

/** Idempotent: Standard-Dokumenttypen für den Mandanten anlegen. */
export async function ensureDefaultDocumentTypes(): Promise<
  { ok: true } | { ok: false; error_code: ErrorCode; error?: string }
> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error_code: "UNAUTHENTICATED" };
  const tenantId = await getTenantId();
  if (!tenantId) return { ok: false, error_code: "TENANT_NOT_SET" };

  const rows = STANDARD_DOCUMENT_TYPE_SEED.map((item) => ({
    tenant_id: tenantId,
    code: item.code,
    name_i18n: item.name_i18n,
    description_i18n: null,
    default_language: "de",
    available_languages: ["de", "en"],
    category_code: item.category_code,
    print_check_required: true,
    output_formats: ["pdf"],
    is_active: true,
  }));

  const { error } = await supabase
    .schema("templates_core")
    .from("template_document_types")
    .upsert(rows, { onConflict: "tenant_id,code", ignoreDuplicates: true });
  if (error) return { ok: false, error_code: "UNKNOWN", error: error.message };
  return { ok: true };
}

export async function listLetterheadDocumentTypes(): Promise<{
  documentTypes: LetterheadDocumentTypeRow[];
  error_code?: ErrorCode;
}> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { documentTypes: [], error_code: "UNAUTHENTICATED" };
  const tenantId = await getTenantId();
  if (!tenantId) return { documentTypes: [], error_code: "TENANT_NOT_SET" };

  await ensureDefaultDocumentTypes();

  const { data, error } = await supabase
    .schema("templates_core")
    .from("template_document_types")
    .select("id, code, name_i18n, category_code")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("code", { ascending: true });

  if (error) return { documentTypes: [], error_code: "UNKNOWN" };
  return { documentTypes: (data ?? []) as LetterheadDocumentTypeRow[] };
}

export async function listLetterheadProfiles(): Promise<{
  profiles: LetterheadProfileRow[];
  error_code?: ErrorCode;
}> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { profiles: [], error_code: "UNAUTHENTICATED" };
  const tenantId = await getTenantId();
  if (!tenantId) return { profiles: [], error_code: "TENANT_NOT_SET" };

  const { data, error } = await supabase
    .schema("core")
    .from("document_letterhead_profiles")
    .select("id, document_type_id, source_format, file_id, html_template")
    .eq("tenant_id", tenantId);

  if (error) return { profiles: [], error_code: "UNKNOWN" };
  return { profiles: (data ?? []) as LetterheadProfileRow[] };
}

export async function resolveDocumentTypeIdByCode(
  tenantId: string,
  code: string,
): Promise<string | null> {
  const { resolveDocumentTypeIdByCode: resolve } = await import(
    "@/lib/company/letterhead-profiles.server"
  );
  return resolve(tenantId, code);
}

export async function resolveLetterheadProfile(input: {
  tenantId: string;
  documentTypeId?: string | null;
  documentTypeCode?: string | null;
}) {
  const { resolveLetterheadProfile: resolve } = await import(
    "@/lib/company/letterhead-profiles.server"
  );
  return resolve(input);
}

export async function uploadLetterheadProfile(
  documentTypeId: string,
  sourceFormat: LetterheadMode,
  formData: FormData,
): Promise<{ ok: true } | { ok: false; error_code: ErrorCode; error?: string }> {
  if (!isLetterheadMode(sourceFormat) || sourceFormat === "html") {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error_code: "UNAUTHENTICATED" };
  const tenantId = await getTenantId();
  if (!tenantId) return { ok: false, error_code: "TENANT_NOT_SET" };

  const { data: docType } = await supabase
    .schema("templates_core")
    .from("template_document_types")
    .select("id, code")
    .eq("id", documentTypeId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!docType) return { ok: false, error_code: "INVALID_PARAMETERS" };

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return { ok: false, error_code: "NO_FILE_PROVIDED" };

  const allowedMime = sourceFormat === "pdf" ? PDF_MIME : WORD_MIME;
  const maxSize = sourceFormat === "pdf" ? PDF_MAX : WORD_MAX;
  if (!allowedMime.includes(file.type)) return { ok: false, error_code: "INVALID_FILE_TYPE" };
  if (file.size > maxSize) return { ok: false, error_code: "FILE_TOO_LARGE" };

  const ext =
    sourceFormat === "pdf"
      ? "pdf"
      : file.name.split(".").pop()?.toLowerCase() || "docx";
  const uuid = crypto.randomUUID();
  const storagePath = `${tenantId}/letterhead/${docType.code}/${sourceFormat}/${uuid}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, buffer, { contentType: file.type, upsert: false });
  if (uploadErr) return { ok: false, error_code: "UPLOAD_FAILED", error: uploadErr.message };

  const { data: fileRow, error: fileErr } = await supabase
    .schema("core")
    .from("files")
    .insert({
      tenant_id: tenantId,
      storage_path: storagePath,
      file_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
      uploaded_by: auth.user.id,
    })
    .select("id")
    .single();
  if (fileErr || !fileRow) {
    return { ok: false, error_code: "UNKNOWN", error: fileErr?.message };
  }

  const { error: upsertErr } = await supabase
    .schema("core")
    .from("document_letterhead_profiles")
    .upsert(
      {
        tenant_id: tenantId,
        document_type_id: documentTypeId,
        source_format: sourceFormat,
        file_id: fileRow.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id,document_type_id,source_format" },
    );
  if (upsertErr) return { ok: false, error_code: "UNKNOWN", error: upsertErr.message };

  revalidatePath("/company/branding");
  return { ok: true };
}

export async function saveLetterheadProfileHtml(
  documentTypeId: string,
  htmlTemplate: string,
): Promise<{ ok: true } | { ok: false; error_code: ErrorCode; error?: string }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error_code: "UNAUTHENTICATED" };
  const tenantId = await getTenantId();
  if (!tenantId) return { ok: false, error_code: "TENANT_NOT_SET" };

  const trimmed = htmlTemplate.trim();
  if (trimmed.length > LETTERHEAD_HTML_MAX) {
    return { ok: false, error_code: "FILE_TOO_LARGE" };
  }

  const { data: docType } = await supabase
    .schema("templates_core")
    .from("template_document_types")
    .select("id")
    .eq("id", documentTypeId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!docType) return { ok: false, error_code: "INVALID_PARAMETERS" };

  const { error } = await supabase
    .schema("core")
    .from("document_letterhead_profiles")
    .upsert(
      {
        tenant_id: tenantId,
        document_type_id: documentTypeId,
        source_format: "html",
        html_template: trimmed,
        file_id: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id,document_type_id,source_format" },
    );
  if (error) return { ok: false, error_code: "UNKNOWN", error: error.message };

  revalidatePath("/company/branding");
  return { ok: true };
}

export async function getLetterheadProfilePreviewUrl(
  fileId: string,
): Promise<string | null> {
  return getBrandingAssetUrl(fileId);
}
