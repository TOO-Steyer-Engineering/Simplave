/**
 * Gestempelte Projektzeit liegt in den Abschnitten der Stempeluhr (hr_core_work_session_segments),
 * nicht in hr_core_time_entries: das Buchen eines Tages schreibt dort nur eine Tageszeile ohne
 * Projekt. Für die Projektansicht werden die Abschnitte je Mitarbeiter und Tag zu einer Zeile
 * zusammengefasst.
 */

export type ProjectSegmentInput = {
  employee_id: string;
  work_date: string;
  started_at: string;
  ended_at: string | null;
};

export type ProjectHoursRow = {
  id: string;
  employee_id: string;
  entry_date: string;
  start_time: string | null;
  end_time: string | null;
  break_minutes: number;
  worked_hours: number;
  description: string | null;
};

function localTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function projectSegmentsToRows(segments: readonly ProjectSegmentInput[]): ProjectHoursRow[] {
  const groups = new Map<string, { employeeId: string; date: string; start: number; end: number; ms: number }>();
  for (const seg of segments) {
    if (!seg.ended_at) continue;
    const start = Date.parse(seg.started_at);
    const end = Date.parse(seg.ended_at);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const key = `${seg.employee_id}:${seg.work_date}`;
    const group = groups.get(key);
    if (group) {
      group.start = Math.min(group.start, start);
      group.end = Math.max(group.end, end);
      group.ms += end - start;
    } else {
      groups.set(key, { employeeId: seg.employee_id, date: seg.work_date, start, end, ms: end - start });
    }
  }
  return [...groups.values()].map((g) => {
    const workedMinutes = Math.round(g.ms / 60_000);
    const spanMinutes = Math.round((g.end - g.start) / 60_000);
    return {
      id: `seg:${g.employeeId}:${g.date}`,
      employee_id: g.employeeId,
      entry_date: g.date,
      start_time: localTime(new Date(g.start).toISOString()),
      end_time: localTime(new Date(g.end).toISOString()),
      // Lücken zwischen den Abschnitten (Pause oder andere Tätigkeit) zählen nicht aufs Projekt.
      break_minutes: Math.max(spanMinutes - workedMinutes, 0),
      worked_hours: Math.round((workedMinutes / 60) * 100) / 100,
      description: null,
    };
  });
}

/**
 * Direkt aufs Projekt gebuchte Zeiteinträge haben Vorrang; gestempelte Tage kommen dazu, wenn
 * für Mitarbeiter und Tag noch keine Projektbuchung existiert. Neueste zuerst.
 */
export function mergeProjectHours(
  entries: readonly ProjectHoursRow[],
  segmentRows: readonly ProjectHoursRow[],
): ProjectHoursRow[] {
  const booked = new Set(entries.map((e) => `${e.employee_id}:${e.entry_date}`));
  const merged = [...entries, ...segmentRows.filter((r) => !booked.has(`${r.employee_id}:${r.entry_date}`))];
  return merged.sort((a, b) => (a.entry_date < b.entry_date ? 1 : a.entry_date > b.entry_date ? -1 : 0));
}
