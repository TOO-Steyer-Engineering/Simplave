import type { MetricSegment } from "@/lib/dashboard/metric-types";

export type TimeEntryRow = { project_id: string; worked_hours: number };
export type ProjectRow = { id: string; name: string };

/** Summiert Ist-Stunden je Projekt; nur Projekte aus der übergebenen Liste. */
export function aggregateHoursByProject(entries: TimeEntryRow[], projects: ProjectRow[]): MetricSegment[] {
  const nameById = new Map(projects.map((p) => [p.id, p.name]));
  const sums = new Map<string, number>();
  for (const e of entries) {
    if (!nameById.has(e.project_id)) continue;
    sums.set(e.project_id, (sums.get(e.project_id) ?? 0) + Number(e.worked_hours || 0));
  }
  return [...sums.entries()].map(([id, value]) => ({ label: nameById.get(id) as string, value }));
}

function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Montag..Sonntag der ISO-Woche für `now` (UTC). */
export function currentIsoWeekRange(now: Date = new Date()): { start: string; end: string } {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dow = d.getUTCDay(); // 0=So..6=Sa
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() + mondayOffset);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return { start: toIso(monday), end: toIso(sunday) };
}
