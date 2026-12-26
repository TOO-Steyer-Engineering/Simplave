export type CalendarView = "day" | "week" | "month";

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
}

export function startOfWeekMonday(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function localDateKeyFromIso(iso: string): string {
  return localDateKey(new Date(iso));
}

export function toDatetimeLocalValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day}T${h}:${min}`;
}

export function defaultEventSlot(focusDate: Date): { startsAt: string; endsAt: string } {
  const start = new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate(), 9, 0);
  const end = new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate(), 10, 0);
  return { startsAt: toDatetimeLocalValue(start), endsAt: toDatetimeLocalValue(end) };
}

export function getCalendarRange(view: CalendarView, focusDate: Date): { from: Date; to: Date } {
  if (view === "day") {
    const from = new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate());
    const to = new Date(from);
    to.setDate(to.getDate() + 1);
    return { from, to };
  }
  if (view === "week") {
    const from = startOfWeekMonday(focusDate);
    const to = new Date(from);
    to.setDate(to.getDate() + 7);
    return { from, to };
  }
  const from = startOfMonth(focusDate);
  const to = new Date(from.getFullYear(), from.getMonth() + 1, 1);
  return { from, to };
}

export function navigateFocusDate(view: CalendarView, focusDate: Date, direction: -1 | 1): Date {
  const d = new Date(focusDate);
  if (view === "day") {
    d.setDate(d.getDate() + direction);
    return d;
  }
  if (view === "week") {
    d.setDate(d.getDate() + direction * 7);
    return d;
  }
  return addMonths(d, direction);
}

export function formatPeriodLabel(view: CalendarView, focusDate: Date, locale: string): string {
  if (view === "day") {
    return focusDate.toLocaleDateString(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  if (view === "week") {
    const start = startOfWeekMonday(focusDate);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const sameMonth = start.getMonth() === end.getMonth();
    const startStr = start.toLocaleDateString(locale, {
      day: "numeric",
      month: sameMonth ? undefined : "short",
    });
    const endStr = end.toLocaleDateString(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return `${startStr} – ${endStr}`;
  }
  return focusDate.toLocaleDateString(locale, { month: "long", year: "numeric" });
}

export function daysInMonthGrid(focusDate: Date): Array<{ date: Date | null; key: string }> {
  const monthStart = startOfMonth(focusDate);
  const totalDays = new Date(focusDate.getFullYear(), focusDate.getMonth() + 1, 0).getDate();
  const firstWeekday = (monthStart.getDay() + 6) % 7;
  const cells: Array<{ date: Date | null; key: string }> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push({ date: null, key: `pad-${i}` });
  for (let day = 1; day <= totalDays; day++) {
    const date = new Date(focusDate.getFullYear(), focusDate.getMonth(), day);
    cells.push({ date, key: localDateKey(date) });
  }
  return cells;
}

export function eventInRange(startsAt: string, from: Date, to: Date): boolean {
  const t = new Date(startsAt).getTime();
  return t >= from.getTime() && t < to.getTime();
}
