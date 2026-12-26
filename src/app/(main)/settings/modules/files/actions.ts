"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { PERMISSION_KEYS, hasPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

export type FilesModuleSettingsInput = {
  files_module_enabled: boolean;
};

/**
 * Der Modulschalter der Dateiablage, nach dem Muster von
 * `settings/modules/documents/actions.ts`.
 *
 * Geschrieben wird die Zeile des **wirksamen** Mandanten und nicht die von
 * `profiles.tenant_id`: `requireFilesAccess` liest den Schalter am wirksamen
 * Mandanten, und nach einem Firmenwechsel waeren das sonst zwei verschiedene
 * Zeilen -- der Schalter hier haette dann keine Wirkung auf das Modul.
 *
 * Zurueck kommt ein Code und nie die Meldung der Datenbank: die Oberflaeche
 * uebersetzt, und ein Fehlertext von PostgREST nennt Tabellen und Politiken.
 */
export async function saveFilesModuleSettings(
  input: FilesModuleSettingsInput
): Promise<{ ok: true } | { ok: false; error: "auth" | "forbidden" | "tenant" | "save_failed" }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.FILES_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "tenant" };

  // `select` nach dem `update`: ohne Treffer meldet PostgREST keinen Fehler, und
  // ein „Gespeichert" auf eine Aenderung, die keine Zeile erreicht hat, waere
  // die unangenehmste Art, den Schalter nicht zu setzen.
  const { data, error } = await supabase
    .from("tenant_settings")
    .update({
      files_module_enabled: input.files_module_enabled,
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId)
    .select("tenant_id");

  if (error) return { ok: false, error: "save_failed" };
  if (!data || data.length === 0) return { ok: false, error: "tenant" };

  revalidatePath(Routes.settings.modules.files);
  // Der Navigationspunkt haengt am Schalter und entsteht im Layout unter
  // `/dashboard` -- ohne dies bliebe er bis zum naechsten harten Laden aus.
  revalidatePath("/dashboard");
  return { ok: true };
}
