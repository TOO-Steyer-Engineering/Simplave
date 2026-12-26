import type { SupabaseClient } from "@supabase/supabase-js";

export type ProjectHoursSumRow = { project_id: string; worked_hours: number };

/**
 * Projektstunden aus der Sicht `project_hours_daily` (direkte Buchungen plus gestempelte
 * Projektabschnitte). Fehlt die Sicht noch (Migration nicht eingespielt), wird wie bisher nur
 * aus den Zeiteinträgen mit Projekt gelesen.
 */
export async function loadProjectHoursRows(
  supabase: SupabaseClient,
  filter: { projectIds?: string[]; tenantId?: string; from?: string; to?: string } = {},
): Promise<ProjectHoursSumRow[]> {
  let view = supabase.from("project_hours_daily").select("project_id, hours");
  if (filter.projectIds) view = view.in("project_id", filter.projectIds);
  if (filter.tenantId) view = view.eq("tenant_id", filter.tenantId);
  if (filter.from) view = view.gte("work_date", filter.from);
  if (filter.to) view = view.lte("work_date", filter.to);
  const { data, error } = await view;
  if (!error) {
    return ((data ?? []) as Array<{ project_id: string; hours: number | string }>).map((row) => ({
      project_id: row.project_id,
      worked_hours: Number(row.hours),
    }));
  }

  let legacy = supabase
    .from("hr_core_time_entries")
    .select("project_id, worked_hours")
    .not("project_id", "is", null);
  if (filter.projectIds) legacy = legacy.in("project_id", filter.projectIds);
  if (filter.tenantId) legacy = legacy.eq("tenant_id", filter.tenantId);
  if (filter.from) legacy = legacy.gte("entry_date", filter.from);
  if (filter.to) legacy = legacy.lte("entry_date", filter.to);
  const { data: legacyRows } = await legacy;
  return ((legacyRows ?? []) as Array<{ project_id: string; worked_hours: number | string }>).map((row) => ({
    project_id: row.project_id,
    worked_hours: Number(row.worked_hours),
  }));
}
