import { getISOWeek, getISOWeekYear } from "date-fns";

import type { TimesheetDayGroup } from "@/lib/self-service/timesheet-types";

export type TimesheetWeekGroup = {
  key: string;
  isoWeek: number;
  isoWeekYear: number;
  /** erster und letzter gebuchter Tag der Woche (YYYY-MM-DD) */
  from: string;
  to: string;
  /** Netto-Stunden der Woche (laufende Zeilen nicht mitgezählt) */
  hours: number;
  days: TimesheetDayGroup[];
};

export function dayNetHours(day: TimesheetDayGroup): number {
  let total = 0;
  for (const customer of day.customers) {
    for (const project of customer.projects) {
      for (const line of project.lines) {
        if (!line.running) total += line.netHours;
      }
    }
  }
  return Math.round(total * 100) / 100;
}

/** Tage (aufsteigend sortiert) zu Kalenderwochen zusammenfassen, mit Wochensumme. */
export function groupDaysByIsoWeek(days: TimesheetDayGroup[]): TimesheetWeekGroup[] {
  const weeks: TimesheetWeekGroup[] = [];
  for (const day of [...days].sort((a, b) => a.workDate.localeCompare(b.workDate))) {
    const noon = new Date(`${day.workDate}T12:00:00`);
    const isoWeek = getISOWeek(noon);
    const isoWeekYear = getISOWeekYear(noon);
    const key = `${isoWeekYear}-W${isoWeek}`;
    let week = weeks[weeks.length - 1];
    if (!week || week.key !== key) {
      week = { key, isoWeek, isoWeekYear, from: day.workDate, to: day.workDate, hours: 0, days: [] };
      weeks.push(week);
    }
    week.days.push(day);
    week.to = day.workDate;
    week.hours = Math.round((week.hours + dayNetHours(day)) * 100) / 100;
  }
  return weeks;
}

/** Kompaktes Datum: „Mi 16.12.“ */
export function formatCompactDay(workDate: string, locale: string): string {
  const d = new Date(`${workDate}T12:00:00`);
  const weekday = d.toLocaleDateString(locale, { weekday: "short" }).replace(/\.$/, "");
  return `${weekday} ${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.`;
}

/** Zeitraum der Woche: „14.–20.12.“ bzw. „28.12.–03.01.“ */
export function formatWeekRange(from: string, to: string): string {
  const a = new Date(`${from}T12:00:00`);
  const b = new Date(`${to}T12:00:00`);
  const dd = (d: Date) => String(d.getDate()).padStart(2, "0");
  const mm = (d: Date) => String(d.getMonth() + 1).padStart(2, "0");
  if (from === to) return `${dd(a)}.${mm(a)}.`;
  if (a.getMonth() === b.getMonth()) return `${dd(a)}.–${dd(b)}.${mm(b)}.`;
  return `${dd(a)}.${mm(a)}.–${dd(b)}.${mm(b)}.`;
}
