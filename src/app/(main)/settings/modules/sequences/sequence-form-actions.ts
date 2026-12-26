"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import {
  isFinanceSequenceType,
  isTypeAllowedForModule,
  type SequenceSettingsModule,
} from "@/lib/sequences/constants";
import {
  requireFinanceRoleForSequences,
  requireHrCoreManage,
  requireProjectsManage,
} from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

function s(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v.trim() : "";
}

function moduleListPath(mod: SequenceSettingsModule): string {
  switch (mod) {
    case "finance":
      return Routes.settings.modules.finance.sequences;
    case "hr":
      return Routes.settings.modules.hr.sequences;
    case "projects":
      return Routes.settings.modules.projects.sequences;
    default:
      return "/settings";
  }
}

function moduleNewPath(mod: SequenceSettingsModule): string {
  switch (mod) {
    case "finance":
      return Routes.settings.modules.finance.sequencesNew;
    case "hr":
      return Routes.settings.modules.hr.sequencesNew;
    case "projects":
      return Routes.settings.modules.projects.sequencesNew;
    default:
      return "/settings";
  }
}

function moduleEditPath(mod: SequenceSettingsModule, id: string): string {
  switch (mod) {
    case "finance":
      return Routes.settings.modules.finance.sequenceEdit(id);
    case "hr":
      return Routes.settings.modules.hr.sequenceEdit(id);
    case "projects":
      return Routes.settings.modules.projects.sequenceEdit(id);
    default:
      return "/settings";
  }
}

/** Finance create form lives under /new/[type]; other modules use /new. */
function newFormPath(mod: SequenceSettingsModule, type?: string): string {
  if (mod === "finance" && type && isFinanceSequenceType(type)) {
    return Routes.settings.modules.finance.sequenceNewForType(type);
  }
  return moduleNewPath(mod);
}

async function clientAndGuard(mod: SequenceSettingsModule) {
  const supabase = await createClient();
  const deny = `${moduleListPath(mod)}?error=forbidden`;
  switch (mod) {
    case "finance":
      await requireFinanceRoleForSequences(supabase, deny);
      break;
    case "hr":
      await requireHrCoreManage(supabase, deny);
      break;
    case "projects":
      await requireProjectsManage(supabase, deny);
      break;
    default:
      redirect(deny);
  }
  return supabase;
}

function parsePadding(v: string): number {
  const n = parseInt(v, 10);
  if (Number.isNaN(n) || n < 1 || n > 20) return 5;
  return n;
}

function parseNextValue(v: string): number {
  const n = parseInt(v, 10);
  if (Number.isNaN(n) || n < 1) return 1;
  return n;
}

export async function createModuleSequence(formData: FormData) {
  const mod = s(formData.get("module")) as SequenceSettingsModule;
  if (mod !== "finance" && mod !== "hr" && mod !== "projects") {
    redirect("/settings/overview?error=invalid");
  }
  const supabase = await clientAndGuard(mod);
  const type = s(formData.get("type"));
  if (!type || !isTypeAllowedForModule(mod, type)) {
    redirect(`${moduleNewPath(mod)}?error=invalid_type`);
  }
  const name = s(formData.get("name"));
  if (!name) {
    redirect(`${newFormPath(mod, type)}?error=name_required`);
  }
  const resetPolicy =
    type === "employee"
      ? "never"
      : s(formData.get("reset_policy")) === "yearly"
        ? "yearly"
        : "never";
  const yearStr = s(formData.get("year"));
  const year =
    type === "employee"
      ? null
      : resetPolicy === "yearly"
        ? (() => {
            const y = parseInt(yearStr, 10);
            return Number.isNaN(y) ? new Date().getFullYear() : y;
          })()
        : null;

  const siteRaw = s(formData.get("site_id"));
  const siteId = siteRaw.length > 0 ? siteRaw : null;

  const { data: tenantId, error: tenantErr } = await supabase.rpc("current_tenant_id");
  if (tenantErr || !tenantId) {
    redirect(`${newFormPath(mod, type)}?error=no_tenant`);
  }

  const payload = {
    tenant_id: tenantId as string,
    site_id: siteId,
    type,
    name,
    description: s(formData.get("description")) || null,
    format_prefix: s(formData.get("format_prefix")),
    format_infix: s(formData.get("format_infix")),
    padding: parsePadding(s(formData.get("padding"))),
    reset_policy: resetPolicy,
    next_value: parseNextValue(s(formData.get("next_value"))),
    year,
    is_active: s(formData.get("is_active")) === "1" || s(formData.get("is_active")) === "true",
  };

  const { error } = await supabase.schema("core").from("number_sequences").insert(payload);
  if (error) {
    redirect(`${newFormPath(mod, type)}?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath(moduleListPath(mod));
  redirect(`${moduleListPath(mod)}?ok=created`);
}

export async function updateModuleSequence(formData: FormData) {
  const mod = s(formData.get("module")) as SequenceSettingsModule;
  if (mod !== "finance" && mod !== "hr" && mod !== "projects") {
    redirect("/settings/overview?error=invalid");
  }
  const id = s(formData.get("id"));
  if (!id) {
    redirect(`${moduleListPath(mod)}?error=missing_id`);
  }
  const supabase = await clientAndGuard(mod);

  const { data: row, error: fetchErr } = await supabase
    .schema("core")
    .from("number_sequences")
    .select("id, type, tenant_id")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !row?.type) {
    redirect(`${moduleListPath(mod)}?error=not_found`);
  }
  if (!isTypeAllowedForModule(mod, row.type as string)) {
    redirect(`${moduleListPath(mod)}?error=forbidden`);
  }

  const rowType = row.type as string;

  const name = s(formData.get("name"));
  if (!name) {
    redirect(`${moduleEditPath(mod, id)}?error=name_required`);
  }
  const resetPolicy =
    rowType === "employee"
      ? "never"
      : s(formData.get("reset_policy")) === "yearly"
        ? "yearly"
        : "never";
  const yearStr = s(formData.get("year"));
  const year =
    rowType === "employee"
      ? null
      : resetPolicy === "yearly"
        ? (() => {
            const y = parseInt(yearStr, 10);
            return Number.isNaN(y) ? new Date().getFullYear() : y;
          })()
        : null;

  const siteRaw = s(formData.get("site_id"));
  const siteId = siteRaw.length > 0 ? siteRaw : null;

  const updatePayload = {
    site_id: siteId,
    name,
    description: s(formData.get("description")) || null,
    format_prefix: s(formData.get("format_prefix")),
    format_infix: s(formData.get("format_infix")),
    padding: parsePadding(s(formData.get("padding"))),
    reset_policy: resetPolicy,
    next_value: parseNextValue(s(formData.get("next_value"))),
    year,
    is_active: s(formData.get("is_active")) === "1" || s(formData.get("is_active")) === "true",
  };

  const { error } = await supabase
    .schema("core")
    .from("number_sequences")
    .update(updatePayload)
    .eq("id", id);

  if (error) {
    redirect(`${moduleEditPath(mod, id)}?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath(moduleListPath(mod));
  redirect(`${moduleListPath(mod)}?ok=updated`);
}
