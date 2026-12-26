"use server";

import { createClient } from "@/lib/database/server";
import { DEFAULT_APP_THEME_PRIMARY } from "@/lib/theme/effective-theme";
import { getCurrentTenantId } from "@/lib/server/request-context";
import { revalidatePath, unstable_noStore } from "next/cache";
import type { ErrorCode } from "@/lib/errors/codes";
import {
  DEFAULT_GUI_SCALE,
  isGuiScaleProfile,
  type GuiScaleProfile,
} from "@/lib/design/gui-scale";
import {
  DEFAULT_SHOW_SCROLLBARS,
  resolveShowScrollbars,
} from "@/lib/design/scrollbars";

import { brandingMediaPublicPath, brandingPublicUrl } from "@/lib/company/branding-public-media";
import {
  isLetterheadMode,
  type LetterheadMode,
} from "@/lib/company/letterhead-types";
import { resolvePublicAppUrlFromEnv } from "@/lib/server/public-app-url";

const BUCKET = "company-branding";
const LOGO_MIME = ["image/png", "image/jpeg", "image/svg+xml"];
const LOGO_MAX = 2 * 1024 * 1024; // 2MB
const FAVICON_MIME = ["image/png", "image/jpeg", "image/webp", "image/svg+xml", "image/x-icon", "image/vnd.microsoft.icon"];
const FAVICON_MAX = 512 * 1024; // 512KB
const PDF_MIME = ["application/pdf"];
const PDF_MAX = 10 * 1024 * 1024; // 10MB
const WORD_MIME = [
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const WORD_MAX = 10 * 1024 * 1024; // 10MB
const LETTERHEAD_HTML_MAX = 256 * 1024; // 256KB
const EMBED_MIME = ["image/png", "image/jpeg"];
const EMBED_MAX = 2 * 1024 * 1024;

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

export type CompanyBranding = {
  display_name: string | null;
  primary_color: string;
  secondary_color: string | null;
  accent_color: string | null;
  /** Shell-Hintergrund Light; null = App-Default `#f5f5f5`. */
  background_color: string | null;
  gui_scale: GuiScaleProfile;
  show_scrollbars: boolean;
  logo_file_id: string | null;
  favicon_file_id: string | null;
  letterhead_pdf_file_id: string | null;
  letterhead_word_file_id: string | null;
  letterhead_mode: LetterheadMode;
  letterhead_html_template: string | null;
  /** Fußzeile des HTML-Briefpapiers (jede Seite unten im PDF). */
  letterhead_footer_html?: string | null;
  use_letterhead_pdf: boolean;
  bank_account_id: string | null;
  created_at: string;
  updated_at: string;
};

/** Gleiche Mandantenauflösung wie im Main-Layout (`requireRequestAccessContext`), um Save/Load nicht auseinanderlaufen zu lassen. */
async function getTenantId(): Promise<string | null> {
  return getCurrentTenantId();
}

export async function loadBranding(): Promise<{
  branding: CompanyBranding | null;
  error_code?: ErrorCode;
}> {
  /** Immer frische Mandantenfarben für Layout + Design-Seite (kein Full-Route-Cache mit Alt-Blau nach Save). */
  unstable_noStore();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { branding: null, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId();

  if (!tenantId) {
    const { data: p, error: pErr } = await supabase
      .from("profiles")
      .select(
        "ui_primary_color, ui_secondary_color, ui_accent_color, ui_background_color, ui_gui_scale, ui_show_scrollbars"
      )
      .eq("id", auth.user.id)
      .maybeSingle();
    if (pErr) {
      return { branding: null, error_code: "UNKNOWN" };
    }
    const pr = p as {
      ui_primary_color: string | null;
      ui_secondary_color: string | null;
      ui_accent_color: string | null;
      ui_background_color: string | null;
      ui_gui_scale: string | null;
      ui_show_scrollbars: boolean | null;
    } | null;
    const gsRaw = pr?.ui_gui_scale;
    const validGuiScale: GuiScaleProfile = isGuiScaleProfile(gsRaw) ? gsRaw : DEFAULT_GUI_SCALE;
    const showScrollbars = resolveShowScrollbars(pr?.ui_show_scrollbars);
    const now = new Date().toISOString();
    return {
      branding: {
        display_name: null,
        primary_color: pr?.ui_primary_color ?? DEFAULT_APP_THEME_PRIMARY,
        secondary_color: pr?.ui_secondary_color ?? null,
        accent_color: pr?.ui_accent_color ?? null,
        background_color: pr?.ui_background_color ?? null,
        gui_scale: validGuiScale,
        show_scrollbars: showScrollbars,
        logo_file_id: null,
        favicon_file_id: null,
        letterhead_pdf_file_id: null,
        letterhead_word_file_id: null,
        letterhead_mode: "pdf",
        letterhead_html_template: null,
        use_letterhead_pdf: false,
        bank_account_id: null,
        created_at: now,
        updated_at: now,
      },
    };
  }

  const { data, error } = await supabase
    .schema("core")
    .from("company_branding")
    .select("*")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    return { branding: null, error_code: "UNKNOWN" };
  }
  if (!data) {
    /** Tenant vorhanden, aber kein company_branding-Row: expliziter Tenant-Default (kein Profil-Fallback).
     * Vermeidet, dass Theme-Probleme durch stillen Fallback auf profiles.ui_* maskiert werden. */
    const now = new Date().toISOString();
    return {
      branding: {
        display_name: null,
        primary_color: DEFAULT_APP_THEME_PRIMARY,
        secondary_color: null,
        accent_color: null,
        background_color: null,
        gui_scale: DEFAULT_GUI_SCALE,
        show_scrollbars: DEFAULT_SHOW_SCROLLBARS,
        logo_file_id: null,
        favicon_file_id: null,
        letterhead_pdf_file_id: null,
        letterhead_word_file_id: null,
        letterhead_mode: "pdf",
        letterhead_html_template: null,
        use_letterhead_pdf: false,
        bank_account_id: null,
        created_at: now,
        updated_at: now,
      },
    };
  }
  const guiScale = data.gui_scale;
  const validGuiScale: GuiScaleProfile = isGuiScaleProfile(guiScale)
    ? guiScale
    : "standard";

  return {
    branding: {
      display_name: data.display_name,
      primary_color: data.primary_color ?? DEFAULT_APP_THEME_PRIMARY,
      secondary_color: data.secondary_color,
      accent_color: data.accent_color,
      background_color: data.background_color ?? null,
      gui_scale: validGuiScale,
      show_scrollbars: resolveShowScrollbars(data.show_scrollbars),
      logo_file_id: data.logo_file_id,
      favicon_file_id: data.favicon_file_id ?? null,
      letterhead_pdf_file_id: data.letterhead_pdf_file_id,
      letterhead_word_file_id: data.letterhead_word_file_id ?? null,
      letterhead_mode: isLetterheadMode(data.letterhead_mode) ? data.letterhead_mode : "pdf",
      letterhead_html_template: data.letterhead_html_template ?? null,
      letterhead_footer_html: (data as { letterhead_footer_html?: string | null }).letterhead_footer_html ?? null,
      use_letterhead_pdf: data.use_letterhead_pdf ?? false,
      bank_account_id: data.bank_account_id ?? null,
      created_at: data.created_at,
      updated_at: data.updated_at,
    },
  };
}

export async function saveBranding(input: {
  display_name?: string;
  primary_color: string;
  secondary_color?: string;
  accent_color?: string;
  use_letterhead_pdf: boolean;
}): Promise<
  | { ok: true }
  | { ok: false; error_code: ErrorCode; error?: string }
> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId();
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  if (!HEX_RE.test(input.primary_color)) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  if (
    input.secondary_color != null &&
    input.secondary_color !== "" &&
    !HEX_RE.test(input.secondary_color)
  ) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  if (
    input.accent_color != null &&
    input.accent_color !== "" &&
    !HEX_RE.test(input.accent_color)
  ) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const { error } = await supabase.schema("core").from("company_branding").upsert(
    {
      tenant_id: tenantId,
      display_name: input.display_name ?? null,
      primary_color: input.primary_color,
      secondary_color: input.secondary_color || null,
      accent_color: input.accent_color || null,
      use_letterhead_pdf: input.use_letterhead_pdf,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" }
  );
  if (error) {
    return { ok: false, error_code: "UNKNOWN", error: error.message };
  }
  revalidatePath("/company/branding");
  revalidatePath("/settings/company/branding");
  revalidatePath("/settings/app/design");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Nur Unternehmensfarben und GUI-Scale aktualisieren (Einstellungen → Design). */
export async function saveCompanyThemeColors(input: {
  primary_color: string;
  secondary_color?: string;
  accent_color?: string;
  background_color?: string;
  gui_scale?: GuiScaleProfile;
  show_scrollbars?: boolean;
}): Promise<
  | { ok: true }
  | { ok: false; error_code: ErrorCode; error?: string }
> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId();
  if (!HEX_RE.test(input.primary_color)) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  if (
    input.secondary_color != null &&
    input.secondary_color !== "" &&
    !HEX_RE.test(input.secondary_color)
  ) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  if (
    input.accent_color != null &&
    input.accent_color !== "" &&
    !HEX_RE.test(input.accent_color)
  ) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  if (
    input.background_color != null &&
    input.background_color !== "" &&
    !HEX_RE.test(input.background_color)
  ) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  if (input.gui_scale != null && !isGuiScaleProfile(input.gui_scale)) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const guiScale: GuiScaleProfile =
    input.gui_scale != null ? input.gui_scale : DEFAULT_GUI_SCALE;
  const showScrollbars =
    input.show_scrollbars != null
      ? resolveShowScrollbars(input.show_scrollbars)
      : DEFAULT_SHOW_SCROLLBARS;
  const backgroundColor = input.background_color || null;

  if (!tenantId) {
    const { error } = await supabase
      .from("profiles")
      .update({
        ui_primary_color: input.primary_color,
        ui_secondary_color: input.secondary_color || null,
        ui_accent_color: input.accent_color || null,
        ui_background_color: backgroundColor,
        ui_gui_scale: guiScale,
        ui_show_scrollbars: showScrollbars,
        updated_at: new Date().toISOString(),
      })
      .eq("id", auth.user.id);
    if (error) {
      return { ok: false, error_code: "UNKNOWN", error: error.message };
    }
  } else {
    const { error } = await supabase
      .schema("core")
      .from("company_branding")
      .upsert(
        {
          tenant_id: tenantId,
          primary_color: input.primary_color,
          secondary_color: input.secondary_color || null,
          accent_color: input.accent_color || null,
          background_color: backgroundColor,
          gui_scale: guiScale,
          show_scrollbars: showScrollbars,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "tenant_id", ignoreDuplicates: false }
      );
    if (error) {
      return { ok: false, error_code: "UNKNOWN", error: error.message };
    }
  }
  revalidatePath("/company/branding");
  revalidatePath("/settings/company/branding");
  revalidatePath("/settings/app/design");
  /** Shell-Theming in `(main)/layout.tsx`; ohne Root-Layout-Revalidation bleibt der Flight-Cache mit alten Farben. */
  revalidatePath("/", "layout");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/settings", "layout");
  revalidatePath("/company", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/company");
  revalidatePath("/settings");
  return { ok: true };
}

/** Briefpapier-Einstellungen (Modus PDF/Word/HTML, Toggle, Bank). */
export async function saveBrandingLetterhead(input: {
  use_letterhead_pdf: boolean;
  bank_account_id?: string | null;
  letterhead_mode?: LetterheadMode;
  letterhead_html_template?: string | null;
  letterhead_footer_html?: string | null;
}): Promise<
  | { ok: true }
  | { ok: false; error_code: ErrorCode; error?: string }
> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId();
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  if (input.bank_account_id != null) {
    const { data: acc } = await supabase
      .from("company_bank_accounts")
      .select("id, tenant_id")
      .eq("id", input.bank_account_id)
      .maybeSingle();
    if (!acc || (acc as { tenant_id: string }).tenant_id !== tenantId) {
      return { ok: false, error_code: "INVALID_PARAMETERS", error: "Bank account not found or tenant mismatch" };
    }
  }
  if (input.letterhead_mode != null && !isLetterheadMode(input.letterhead_mode)) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const htmlTemplate = input.letterhead_html_template?.trim() ?? null;
  if (htmlTemplate != null && htmlTemplate.length > LETTERHEAD_HTML_MAX) {
    return { ok: false, error_code: "FILE_TOO_LARGE" };
  }
  const updatePayload: Record<string, unknown> = {
    use_letterhead_pdf: input.use_letterhead_pdf,
    updated_at: new Date().toISOString(),
  };
  if (input.letterhead_mode != null) {
    updatePayload.letterhead_mode = input.letterhead_mode;
  }
  if (input.letterhead_html_template !== undefined) {
    updatePayload.letterhead_html_template = htmlTemplate;
  }
  const footerHtml = input.letterhead_footer_html?.trim() || null;
  if (footerHtml != null && footerHtml.length > LETTERHEAD_HTML_MAX) {
    return { ok: false, error_code: "FILE_TOO_LARGE" };
  }
  if (input.letterhead_footer_html !== undefined) {
    updatePayload.letterhead_footer_html = footerHtml;
  }
  if (input.bank_account_id !== undefined) {
    updatePayload.bank_account_id = input.bank_account_id;
  }
  const { data: row } = await supabase
    .schema("core")
    .from("company_branding")
    .select("primary_color, display_name")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!row) {
    const { error: insErr } = await supabase
      .schema("core")
      .from("company_branding")
      .insert({
        tenant_id: tenantId,
        primary_color: DEFAULT_APP_THEME_PRIMARY,
        use_letterhead_pdf: input.use_letterhead_pdf,
        letterhead_mode: input.letterhead_mode ?? "pdf",
        letterhead_html_template: htmlTemplate,
        letterhead_footer_html: footerHtml,
        bank_account_id: input.bank_account_id ?? null,
        updated_at: new Date().toISOString(),
      });
    if (insErr) {
      return { ok: false, error_code: "UNKNOWN", error: insErr.message };
    }
    revalidatePath("/company/branding");
    revalidatePath("/settings/company/branding");
    return { ok: true };
  } else {
    const { error } = await supabase
      .schema("core")
      .from("company_branding")
      .update(updatePayload)
      .eq("tenant_id", tenantId);
    if (error) {
      return { ok: false, error_code: "UNKNOWN", error: error.message };
    }
  }
  revalidatePath("/company/branding");
  revalidatePath("/settings/company/branding");
  return { ok: true };
}

export async function uploadBrandingAsset(
  kind: "logo" | "favicon" | "letterhead_pdf" | "letterhead_word",
  formData: FormData
): Promise<
  | { ok: true }
  | { ok: false; error_code: ErrorCode; error?: string }
> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId();
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { ok: false, error_code: "NO_FILE_PROVIDED" };
  }
  const allowedMime =
    kind === "logo"
      ? LOGO_MIME
      : kind === "favicon"
        ? FAVICON_MIME
        : kind === "letterhead_word"
          ? WORD_MIME
          : PDF_MIME;
  const maxSize =
    kind === "logo"
      ? LOGO_MAX
      : kind === "favicon"
        ? FAVICON_MAX
        : kind === "letterhead_word"
          ? WORD_MAX
          : PDF_MAX;
  if (!allowedMime.includes(file.type)) {
    return { ok: false, error_code: "INVALID_FILE_TYPE" };
  }
  if (file.size > maxSize) {
    return { ok: false, error_code: "FILE_TOO_LARGE" };
  }
  const ext =
    kind === "letterhead_pdf"
      ? "pdf"
      : kind === "letterhead_word"
        ? file.name.split(".").pop()?.toLowerCase() || "docx"
        : file.name.split(".").pop()?.toLowerCase() || "png";
  const uuid = crypto.randomUUID();
  const storagePath =
    kind === "logo"
      ? `${tenantId}/logo/${uuid}.${ext}`
      : kind === "favicon"
        ? `${tenantId}/favicon/${uuid}.${ext}`
        : kind === "letterhead_word"
          ? `${tenantId}/letterhead-word/${uuid}.${ext}`
          : `${tenantId}/letterhead/${uuid}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadErr } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });
  if (uploadErr) {
    return { ok: false, error_code: "UPLOAD_FAILED", error: uploadErr.message };
  }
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
  const col =
    kind === "logo"
      ? "logo_file_id"
      : kind === "favicon"
        ? "favicon_file_id"
        : kind === "letterhead_word"
          ? "letterhead_word_file_id"
          : "letterhead_pdf_file_id";
  const upsertPayload: Record<string, unknown> = {
    tenant_id: tenantId,
    [col]: fileRow.id,
    updated_at: new Date().toISOString(),
  };
  if (kind === "letterhead_pdf") {
    upsertPayload.letterhead_mode = "pdf";
  }
  if (kind === "letterhead_word") {
    upsertPayload.letterhead_mode = "word";
  }
  const { error: upsertErr } = await supabase.schema("core").from("company_branding").upsert(
    upsertPayload,
    { onConflict: "tenant_id" }
  );
  if (upsertErr) {
    return { ok: false, error_code: "UNKNOWN", error: upsertErr.message };
  }
  revalidatePath("/company/branding");
  revalidatePath("/settings/company/branding");
  revalidatePath("/company/profile");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function uploadBrandingEmbed(formData: FormData): Promise<
  { ok: true; url: string } | { ok: false; error_code: ErrorCode; error?: string }
> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId();
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { ok: false, error_code: "NO_FILE_PROVIDED" };
  }
  if (!EMBED_MIME.includes(file.type)) {
    return { ok: false, error_code: "INVALID_FILE_TYPE" };
  }
  if (file.size > EMBED_MAX) {
    return { ok: false, error_code: "FILE_TOO_LARGE" };
  }
  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const uuid = crypto.randomUUID();
  const storagePath = `${tenantId}/embeds/${uuid}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadErr } = await supabase.storage.from(BUCKET).upload(storagePath, buffer, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadErr) {
    return { ok: false, error_code: "UPLOAD_FAILED", error: uploadErr.message };
  }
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
  const path = brandingMediaPublicPath(fileRow.id);
  const url = brandingPublicUrl(resolvePublicAppUrlFromEnv(), path) || path;
  return { ok: true, url };
}

export async function getBrandingAssetUrl(fileId: string): Promise<string | null> {
  const supabase = await createClient();
  const tenantId = await getTenantId();
  if (!tenantId) return null;
  const { data: file, error } = await supabase
    .schema("core")
    .from("files")
    .select("storage_path")
    .eq("id", fileId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error || !file?.storage_path) return null;
  const { data: signed } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(file.storage_path, 3600);
  return signed?.signedUrl ?? null;
}
