/** Termine ohne Kalender bleiben sichtbar. Ausgeblendete Kalender-IDs fallen weg. */
export function eventMatchesVisibleCalendars(
  calendarId: string | null | undefined,
  hiddenCalendarIds: ReadonlySet<string>,
): boolean {
  if (!calendarId) return true;
  return !hiddenCalendarIds.has(calendarId);
}

export function filterEventsByHiddenCalendars<T extends { calendar_id?: string | null }>(
  events: T[],
  hiddenCalendarIds: ReadonlySet<string>,
): T[] {
  return events.filter((event) => eventMatchesVisibleCalendars(event.calendar_id, hiddenCalendarIds));
}
