import { getISOWeek, getISOWeekYear } from "date-fns";

export type TimeEntryWeekSlice = {
  id: string;
  entry_date: string;
  worked_hours: number;
};

export type TimeEntryWeekGroup<T extends TimeEntryWeekSlice> = {
  isoWeek: number;
  isoWeekYear: number;
  hours: number;
  entries: T[];
};

export function groupTimeEntriesByIsoWeek<T extends TimeEntryWeekSlice>(
  entries: T[],
): TimeEntryWeekGroup<T>[] {
  const groups: TimeEntryWeekGroup<T>[] = [];

  for (const entry of entries) {
    const workDate = new Date(`${entry.entry_date}T12:00:00`);
    const isoWeek = getISOWeek(workDate);
    const isoWeekYear = getISOWeekYear(workDate);
    const last = groups[groups.length - 1];
    if (last && last.isoWeek === isoWeek && last.isoWeekYear === isoWeekYear) {
      last.entries.push(entry);
      last.hours += entry.worked_hours;
      continue;
    }
    groups.push({
      isoWeek,
      isoWeekYear,
      hours: entry.worked_hours,
      entries: [entry],
    });
  }

  for (const group of groups) {
    group.hours = Math.round(group.hours * 100) / 100;
  }

  return groups;
}
