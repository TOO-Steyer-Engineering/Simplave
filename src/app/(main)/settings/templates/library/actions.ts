"use server";

import { createClient } from "@/lib/database/server";
import { revalidatePath } from "next/cache";
import type { ErrorCode } from "@/lib/errors/codes";
import { DEFAULT_EDITOR_STATE } from "@/lib/templates/editorState";

// ─── Row types (strict, no any) ─────────────────────────────────────────────
export type DocumentTypeRow = {
  id: string;
  tenant_id: string;
  code: string;
  name_i18n: Record<string, string>;
  description_i18n: Record<string, string> | null;
  default_language: string;
  available_languages: string[];
  category_code: string | null;
  print_check_required: boolean;
  output_formats: string[];
  render_profile_ref: string | null;
  print_check_profile_ref: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type TemplateDefinitionRow = {
  id: string;
  tenant_id: string;
  document_type_id: string;
  scope: "tenant_default" | "customer_override";
  customer_id: string | null;
  name: string;
  mode: "pdf_background_overlay" | "builder_native";
  status: "draft" | "review_ready" | "active" | "archived" | "deprecated";
  active_version_id: string | null;
  bank_account_id: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type TemplateVersionRow = {
  id: string;
  tenant_id: string;
  template_id: string;
  version_number: number;
  is_active: boolean;
  page_size: string;
  unit: "mm";
  grid_mm: number;
  snap_enabled: boolean;
  safe_area: Record<string, unknown>;
  theme_json: Record<string, unknown>;
  layout_json: Record<string, unknown>;
  variable_keys: string[];
  background_asset_ref: Record<string, unknown> | null;
  background_transform: Record<string, unknown> | null;
  change_note: string | null;
  created_by: string | null;
  created_at: string;
};

export type RenderProfileRow = {
  id: string;
  tenant_id: string;
  code: string;
  output_formats: string[];
  renderer_engine: string;
  engine_options: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

// ─── Helpers ────────────────────────────────────────────────────────────────
async function getTenantId(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<string | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", auth.user.id)
    .limit(1)
    .single();
  return (profile?.tenant_id as string) ?? null;
}

type Ok<T> = { ok: true; data: T };
type Err = { ok: false; error_code: ErrorCode; error?: string };
type Result<T> = Ok<T> | Err;

// ─── Document Types ─────────────────────────────────────────────────────────
export async function listDocumentTypes(): Promise<
  Result<DocumentTypeRow[]>
> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  const { data, error } = await supabase
    .schema("templates_core")
    .from("template_document_types")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("code", { ascending: true });
  if (error) {
    return { ok: false, error_code: "UNKNOWN", error: error.message };
  }
  return { ok: true, data: (data ?? []) as DocumentTypeRow[] };
}

export async function createDocumentType(input: {
  code: string;
  name: string;
}): Promise<Result<DocumentTypeRow>> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  const code = input.code?.trim();
  const name = input.name?.trim();
  if (!code || !name) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const { data, error } = await supabase
    .schema("templates_core")
    .from("template_document_types")
    .insert({
      tenant_id: tenantId,
      code,
      name_i18n: { de: name, en: name },
      description_i18n: null,
      default_language: "de",
      available_languages: ["de", "en"],
      output_formats: ["pdf"],
    })
    .select()
    .single();
  if (error) {
    return { ok: false, error_code: "UNKNOWN", error: error.message };
  }
  revalidatePath("/settings/templates/library");
  return { ok: true, data: data as DocumentTypeRow };
}

export async function updateDocumentType(
  id: string,
  input: { code?: string; name?: string }
): Promise<Result<DocumentTypeRow>> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (input.code !== undefined) {
    const code = input.code?.trim();
    if (!code) return { ok: false, error_code: "INVALID_PARAMETERS" };
    updates.code = code;
  }
  if (input.name !== undefined) {
    const name = input.name?.trim();
    if (!name) return { ok: false, error_code: "INVALID_PARAMETERS" };
    updates.name_i18n = { de: name, en: name };
  }
  const { data, error } = await supabase
    .schema("templates_core")
    .from("template_document_types")
    .update(updates)
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .select()
    .single();
  if (error) {
    return { ok: false, error_code: "UNKNOWN", error: error.message };
  }
  revalidatePath("/settings/templates/library");
  return { ok: true, data: data as DocumentTypeRow };
}

// ─── Templates ─────────────────────────────────────────────────────────────
export type TemplateListItem = TemplateDefinitionRow & {
  document_type?: { code: string; name_i18n: Record<string, string> } | null;
  active_version?: { version_number: number } | null;
};

export async function listTemplates(): Promise<Result<TemplateListItem[]>> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  const { data: defs, error } = await supabase
    .schema("templates_core")
    .from("template_definitions")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false });
  if (error) {
    return { ok: false, error_code: "UNKNOWN", error: error.message };
  }
  const items = (defs ?? []) as TemplateDefinitionRow[];
  if (items.length === 0) {
    return { ok: true, data: [] };
  }
  const docTypeIds = [...new Set(items.map((d) => d.document_type_id))];
  const { data: docTypes } = await supabase
    .schema("templates_core")
    .from("template_document_types")
    .select("id, code, name_i18n")
    .in("id", docTypeIds);
  const docTypeMap = new Map(
    (docTypes ?? []).map((d) => [d.id, d as { code: string; name_i18n: Record<string, string> }])
  );
  const versionIds = items
    .map((d) => d.active_version_id)
    .filter((id): id is string => !!id);
  let versionMap = new Map<string, { version_number: number }>();
  if (versionIds.length > 0) {
    const { data: versions } = await supabase
      .schema("templates_core")
      .from("template_versions")
      .select("id, version_number")
      .in("id", versionIds);
    versionMap = new Map(
      (versions ?? []).map((v) => [v.id, { version_number: v.version_number }])
    );
  }
  const result: TemplateListItem[] = items.map((d) => ({
    ...d,
    document_type: docTypeMap.get(d.document_type_id) ?? null,
    active_version: d.active_version_id
      ? versionMap.get(d.active_version_id) ?? null
      : null,
  }));
  return { ok: true, data: result };
}

export type TemplateDetailData = TemplateDefinitionRow & {
  document_type?: DocumentTypeRow | null;
  versions?: TemplateVersionRow[];
};

export async function getTemplateDetail(
  templateId: string
): Promise<Result<TemplateDetailData>> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  if (!templateId?.trim()) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const { data: def, error: defErr } = await supabase
    .schema("templates_core")
    .from("template_definitions")
    .select("*")
    .eq("id", templateId)
    .eq("tenant_id", tenantId)
    .single();
  if (defErr || !def) {
    return { ok: false, error_code: "UNKNOWN", error: defErr?.message };
  }
  const [docTypeRes, versionsRes] = await Promise.all([
    supabase
      .schema("templates_core")
      .from("template_document_types")
      .select("*")
      .eq("id", def.document_type_id)
      .eq("tenant_id", tenantId)
      .single(),
    supabase
      .schema("templates_core")
      .from("template_versions")
      .select("*")
      .eq("template_id", templateId)
      .eq("tenant_id", tenantId)
      .order("version_number", { ascending: false }),
  ]);
  const detail: TemplateDetailData = {
    ...def,
    document_type: (docTypeRes.data as DocumentTypeRow) ?? null,
    versions: (versionsRes.data ?? []) as TemplateVersionRow[],
  };
  return { ok: true, data: detail };
}

export async function createTemplate(input: {
  name: string;
  document_type_id: string;
  mode?: "pdf_background_overlay" | "builder_native";
  scope?: "tenant_default" | "customer_override";
  customer_id?: string | null;
}): Promise<Result<{ id: string }>> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  const name = input.name?.trim();
  const documentTypeId = input.document_type_id?.trim();
  if (!name || !documentTypeId) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const mode = input.mode ?? "pdf_background_overlay";
  const scope = input.scope ?? "tenant_default";
  const customerId =
    scope === "customer_override" ? input.customer_id ?? null : null;
  if (scope === "customer_override" && !customerId) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const { data: def, error: defErr } = await supabase
    .schema("templates_core")
    .from("template_definitions")
    .insert({
      tenant_id: tenantId,
      document_type_id: documentTypeId,
      name,
      mode,
      scope,
      customer_id: customerId,
      status: "draft",
      created_by: auth.user.id,
      updated_by: auth.user.id,
    })
    .select("id")
    .single();
  if (defErr || !def) {
    return { ok: false, error_code: "UNKNOWN", error: defErr?.message };
  }
  const { data: ver, error: verErr } = await supabase
    .schema("templates_core")
    .from("template_versions")
    .insert({
      tenant_id: tenantId,
      template_id: def.id,
      version_number: 1,
      is_active: true,
      layout_json: DEFAULT_EDITOR_STATE as unknown as Record<string, unknown>,
      created_by: auth.user.id,
    })
    .select("id")
    .single();
  if (verErr || !ver) {
    return { ok: false, error_code: "UNKNOWN", error: verErr?.message };
  }
  await supabase
    .schema("templates_core")
    .from("template_definitions")
    .update({
      active_version_id: ver.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", def.id)
    .eq("tenant_id", tenantId);
  revalidatePath("/settings/templates/library");
  return { ok: true, data: { id: def.id } };
}

export async function updateTemplateMeta(
  templateId: string,
  input: {
    name?: string;
    status?: "draft" | "review_ready" | "active" | "archived" | "deprecated";
    scope?: "tenant_default" | "customer_override";
    customer_id?: string | null;
    mode?: "pdf_background_overlay" | "builder_native";
    document_type_id?: string;
    bank_account_id?: string | null;
  }
): Promise<Result<TemplateDefinitionRow>> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  if (!templateId?.trim()) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const updates: Record<string, unknown> = {
    updated_by: auth.user.id,
    updated_at: new Date().toISOString(),
  };
  if (input.name !== undefined) {
    const name = input.name?.trim();
    if (!name) return { ok: false, error_code: "INVALID_PARAMETERS" };
    updates.name = name;
  }
  if (input.status !== undefined) updates.status = input.status;
  if (input.scope !== undefined) {
    updates.scope = input.scope;
    if (input.scope === "tenant_default") {
      updates.customer_id = null;
    } else if (input.customer_id !== undefined) {
      updates.customer_id = input.customer_id;
    }
  }
  if (input.customer_id !== undefined && input.scope !== "tenant_default") {
    updates.customer_id = input.customer_id;
  }
  if (input.mode !== undefined) updates.mode = input.mode;
  if (input.document_type_id !== undefined) {
    updates.document_type_id = input.document_type_id;
  }
  if (input.bank_account_id !== undefined) {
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
    updates.bank_account_id = input.bank_account_id;
  }
  const { data, error } = await supabase
    .schema("templates_core")
    .from("template_definitions")
    .update(updates)
    .eq("id", templateId)
    .eq("tenant_id", tenantId)
    .select()
    .single();
  if (error) {
    return { ok: false, error_code: "UNKNOWN", error: error.message };
  }
  revalidatePath("/settings/templates/library");
  revalidatePath(`/settings/templates/library/${templateId}`);
  return { ok: true, data: data as TemplateDefinitionRow };
}

export async function createNewVersion(
  templateId: string
): Promise<Result<TemplateVersionRow>> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  if (!templateId?.trim()) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const { data: maxVer } = await supabase
    .schema("templates_core")
    .from("template_versions")
    .select("version_number")
    .eq("template_id", templateId)
    .eq("tenant_id", tenantId)
    .order("version_number", { ascending: false })
    .limit(1)
    .single();
  const nextNum = (maxVer?.version_number ?? 0) + 1;
  const { data: latest } = await supabase
    .schema("templates_core")
    .from("template_versions")
    .select("*")
    .eq("template_id", templateId)
    .eq("tenant_id", tenantId)
    .order("version_number", { ascending: false })
    .limit(1)
    .single();
  const clone = (latest ?? {}) as Record<string, unknown>;
  const layoutJson =
    clone.layout_json && Object.keys(clone.layout_json as object).length > 0
      ? (clone.layout_json as Record<string, unknown>)
      : (DEFAULT_EDITOR_STATE as unknown as Record<string, unknown>);
  const { data: ver, error } = await supabase
    .schema("templates_core")
    .from("template_versions")
    .insert({
      tenant_id: tenantId,
      template_id: templateId,
      version_number: nextNum,
      is_active: false,
      page_size: clone.page_size ?? "A4",
      unit: clone.unit ?? "mm",
      grid_mm: clone.grid_mm ?? 2,
      snap_enabled: clone.snap_enabled ?? true,
      safe_area: clone.safe_area ?? {},
      theme_json: clone.theme_json ?? {},
      layout_json: layoutJson,
      variable_keys: clone.variable_keys ?? [],
      background_asset_ref: clone.background_asset_ref ?? null,
      background_transform: clone.background_transform ?? null,
      change_note: null,
      created_by: auth.user.id,
    })
    .select()
    .single();
  if (error) {
    return { ok: false, error_code: "UNKNOWN", error: error.message };
  }
  revalidatePath("/settings/templates/library");
  revalidatePath(`/settings/templates/library/${templateId}`);
  return { ok: true, data: ver as TemplateVersionRow };
}

export async function setActiveVersion(
  templateId: string,
  versionId: string
): Promise<Result<void>> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return { ok: false, error_code: "UNAUTHENTICATED" };
  }
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    return { ok: false, error_code: "TENANT_NOT_SET" };
  }
  if (!templateId?.trim() || !versionId?.trim()) {
    return { ok: false, error_code: "INVALID_PARAMETERS" };
  }
  const { error: unsetErr } = await supabase
    .schema("templates_core")
    .from("template_versions")
    .update({ is_active: false })
    .eq("template_id", templateId)
    .eq("tenant_id", tenantId);
  if (unsetErr) {
    return { ok: false, error_code: "UNKNOWN", error: unsetErr.message };
  }
  const { error: setErr } = await supabase
    .schema("templates_core")
    .from("template_versions")
    .update({ is_active: true })
    .eq("id", versionId)
    .eq("template_id", templateId)
    .eq("tenant_id", tenantId);
  if (setErr) {
    return { ok: false, error_code: "UNKNOWN", error: setErr.message };
  }
  await supabase
    .schema("templates_core")
    .from("template_definitions")
    .update({
      active_version_id: versionId,
      updated_by: auth.user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", templateId)
    .eq("tenant_id", tenantId);
  revalidatePath("/settings/templates/library");
  revalidatePath(`/settings/templates/library/${templateId}`);
  return { ok: true, data: undefined };
}

export async function archiveTemplate(
  templateId: string
): Promise<Result<void>> {
  const res = await updateTemplateMeta(templateId, { status: "archived" });
  if (!res.ok) return res;
  return { ok: true, data: undefined };
}
