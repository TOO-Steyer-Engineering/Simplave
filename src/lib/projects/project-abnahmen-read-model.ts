/**
 * Read-only Kontext für die Abnahmen-Route (Closure 05).
 * Keine eigene Persistenz für Abnahme-Workflows — nur kanonische `public.projects`-Felder.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type ProjectAbnahmenPageContext = {
  projectId: string;
  code: string | null;
  name: string;
  isActive: boolean;
};

type ProjectsAbnahmenRow = {
  id: string;
  code: string | null;
  name: string;
  is_active: boolean;
};

export function mapProjectsRowToAbnahmenPageContext(row: ProjectsAbnahmenRow): ProjectAbnahmenPageContext {
  return {
    projectId: row.id,
    code: row.code,
    name: row.name,
    isActive: row.is_active,
  };
}

export async function loadProjectAbnahmenPageContext(
  supabase: SupabaseClient,
  projectId: string,
): Promise<ProjectAbnahmenPageContext | null> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, code, name, is_active")
    .eq("id", projectId)
    .maybeSingle();

  if (error || !data) return null;
  return mapProjectsRowToAbnahmenPageContext(data as ProjectsAbnahmenRow);
}
