/**
 * FPCF1 / FPAU1: Explizite Projekt-Allokation — nur Tenant-kanonische `public.projects`-IDs,
 * keine Heuristik. DB-Trigger ergänzen; hier serverseitige Vorprüfung für klare Fehlerantworten.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type ResolveOptionalProjectIdResult =
  | { ok: true; projectId: string | null }
  | { ok: false; reason: "invalid_project" };

/** Leerstring / Whitespace → kein Projekt (NULL). */
export function parseOptionalProjectIdFromForm(raw: FormDataEntryValue | null | undefined): string | null {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (s === "") return null;
  return s;
}

/**
 * Wenn `projectId` gesetzt ist: muss eine Zeile in `public.projects` mit gleichem `tenant_id` existieren.
 */
export async function resolveOptionalProjectIdForTenant(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string | null
): Promise<ResolveOptionalProjectIdResult> {
  if (projectId === null) {
    return { ok: true, projectId: null };
  }
  const { data, error } = await supabase
    .from("projects")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("id", projectId)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, reason: "invalid_project" };
  }
  return { ok: true, projectId };
}

/** Anzeige-Labels für bereits validierte Projekt-IDs (Liste/Detail). */
export async function loadProjectLabelsByIds(
  supabase: SupabaseClient,
  tenantId: string,
  ids: readonly string[]
): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const { data } = await supabase
    .from("projects")
    .select("id, code, name")
    .eq("tenant_id", tenantId)
    .in("id", unique);
  const map = new Map<string, string>();
  for (const row of data ?? []) {
    const r = row as { id: string; code: string | null; name: string | null };
    const code = r.code?.trim() ?? "";
    const name = r.name?.trim() ?? "";
    const label = [code, name].filter((x) => x.length > 0).join(" — ") || r.id;
    map.set(r.id, label);
  }
  return map;
}
