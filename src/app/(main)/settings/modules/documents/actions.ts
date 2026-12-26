"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFilesAccess } from "@/lib/files/access.server";
import { ensureProjectTemplateFolders } from "@/lib/files/project-files-folder.server";
import {
  parseProjectFolderTemplate,
  type ProjectFolderTemplateEntry,
} from "@/lib/files/project-folder-template";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

export type DocumentsModuleSettingsInput = {
  documents_module_enabled: boolean;
  documents_ingress_manual_upload_enabled: boolean;
  documents_hub_sidebar_enabled: boolean;
};

export async function saveDocumentsModuleSettings(
  input: DocumentsModuleSettingsInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const { error } = await supabase
    .from("tenant_settings")
    .update({
      documents_module_enabled: input.documents_module_enabled,
      documents_mode: "basic",
      documents_storage_mode: "internal",
      documents_ingress_manual_upload_enabled: input.documents_ingress_manual_upload_enabled,
      documents_ki_fallback_mode: "forbidden",
      documents_hub_sidebar_enabled: input.documents_hub_sidebar_enabled,
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId);

  if (error) return { ok: false, error: error.message };
  revalidatePath(Routes.settings.modules.documents);
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function saveProjectFolderTemplate(
  entries: ProjectFolderTemplateEntry[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "auth" };

  const parsed = parseProjectFolderTemplate(entries);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const { data, error } = await supabase
    .from("tenant_settings")
    .update({
      project_folder_template: parsed.entries,
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId)
    .select("tenant_id");

  if (error || !data || data.length === 0) return { ok: false, error: "invalid" };

  revalidatePath(Routes.settings.modules.documents);
  return { ok: true };
}

export async function applyProjectFolderTemplate(): Promise<
  { ok: true; count: number } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }

  try {
    const access = await requireFilesAccess();
    if (!access.canWrite) return { ok: false, error: "files_write" };
  } catch {
    return { ok: false, error: "files_write" };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "auth" };

  const { data: projects, error } = await supabase
    .from("projects")
    .select("name")
    .eq("tenant_id", tenantId)
    .eq("is_active", true);

  if (error) return { ok: false, error: "invalid" };

  const rows = projects ?? [];
  for (const row of rows) {
    const name = typeof row.name === "string" ? row.name : "";
    await ensureProjectTemplateFolders(name);
  }
  return { ok: true, count: rows.length };
}
