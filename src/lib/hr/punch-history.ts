import { getISOWeek, getISOWeekYear } from "date-fns";

/** Ein Stempel-Abschnitt aus hr_core_work_session_segments (eigene Zeiten). */
export type PunchHistorySegmentInput = {
  segment_type: string;
  project_id: string | null;
  work_date: string;
  started_at: string;
  ended_at: string | null;
};

export type PunchHistoryDay = {
  date: string;
  /** Gearbeitete Stunden ohne Pausen. */
  hours: number;
  start: string;
  end: string;
  /** Pausen des Tages in Minuten. */
  breakMinutes: number;
  /** Projekt-Bezeichnungen des Tages; leer = nur intern. */
  projects: string[];
};

export type PunchHistoryWeek = {
  isoWeek: number;
  isoWeekYear: number;
  hours: number;
  /** erster und letzter gebuchter Tag der Woche (YYYY-MM-DD) */
  from: string;
  to: string;
  days: PunchHistoryDay[];
};

function localTime(ms: number, timeZone?: string): string {
  if (timeZone) {
    return new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(
      new Date(ms),
    );
  }
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Wochenliste wie auf dem Stundenzettel: KW mit Summe, darunter die Tage (neueste zuerst).
 * Pausen zählen nicht; laufende Abschnitte zählen bis `nowMs`.
 */
export function buildPunchHistory(
  segments: readonly PunchHistorySegmentInput[],
  projectLabel: (projectId: string) => string,
  nowMs: number = Date.now(),
  /** Zeitzone für Beginn/Ende; ohne Angabe die Zeitzone der Laufzeit (im Browser richtig, auf dem Server UTC). */
  timeZone?: string,
): PunchHistoryWeek[] {
  type DayAcc = { ms: number; start: number; end: number; projects: Set<string> };
  const days = new Map<string, DayAcc>();
  const breaks = new Map<string, number>();
  for (const seg of segments) {
    const start = Date.parse(seg.started_at);
    const end = seg.ended_at ? Date.parse(seg.ended_at) : nowMs;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    if (seg.segment_type === "BREAK") {
      breaks.set(seg.work_date, (breaks.get(seg.work_date) ?? 0) + (end - start));
      continue;
    }
    const day = days.get(seg.work_date) ?? { ms: 0, start, end, projects: new Set<string>() };
    day.ms += end - start;
    day.start = Math.min(day.start, start);
    day.end = Math.max(day.end, end);
    if (seg.project_id) day.projects.add(projectLabel(seg.project_id));
    days.set(seg.work_date, day);
  }

  const weeks: PunchHistoryWeek[] = [];
  const sortedDates = [...days.keys()].sort().reverse();
  for (const date of sortedDates) {
    const day = days.get(date)!;
    const noon = new Date(`${date}T12:00:00`);
    const isoWeek = getISOWeek(noon);
    const isoWeekYear = getISOWeekYear(noon);
    const entry: PunchHistoryDay = {
      date,
      hours: round2(day.ms / 3_600_000),
      start: localTime(day.start, timeZone),
      end: localTime(day.end, timeZone),
      breakMinutes: Math.round((breaks.get(date) ?? 0) / 60_000),
      projects: [...day.projects],
    };
    const last = weeks[weeks.length - 1];
    if (last && last.isoWeek === isoWeek && last.isoWeekYear === isoWeekYear) {
      last.days.push(entry);
      last.hours = round2(last.hours + entry.hours);
      last.from = date;
    } else {
      weeks.push({ isoWeek, isoWeekYear, hours: entry.hours, from: date, to: date, days: [entry] });
    }
  }
  return weeks;
}

/** Window-Event nach Stempeln oder manuellem Eintrag: offene Stundenlisten laden neu. */
export const PUNCH_CHANGED_EVENT = "simplave:punch-changed";

export function notifyPunchChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PUNCH_CHANGED_EVENT));
}
