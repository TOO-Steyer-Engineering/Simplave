export const HOUR_HEIGHT_PX = 48;
export const GRID_HOURS = 24;
export const GRID_DAY_HEIGHT_PX = HOUR_HEIGHT_PX * GRID_HOURS;
/** Scroll startet am frühen Vormittag, nicht um Mitternacht. */
export const GRID_INITIAL_SCROLL_HOUR = 7;

export type GridInterval = {
  id: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
};

export type PositionedInterval = GridInterval & {
  top: number;
  height: number;
  lane: number;
  laneCount: number;
};

export function isoWeekNumber(date: Date): number {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

export function formatTimeZoneLabel(date: Date = new Date()): string {
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  if (minutes === 0) return `GMT${sign}${hours}`;
  return `GMT${sign}${hours}:${String(minutes).padStart(2, "0")}`;
}

function dayBounds(day: Date): { start: number; end: number } {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  return { start, end: start + 86_400_000 };
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function layoutDayEvents(events: GridInterval[], day: Date): {
  allDay: GridInterval[];
  timed: PositionedInterval[];
} {
  const { start, end } = dayBounds(day);
  const allDay: GridInterval[] = [];
  const clipped: Array<GridInterval & { start: number; end: number }> = [];

  for (const event of events) {
    const eventStart = new Date(event.startsAt).getTime();
    const eventEnd = new Date(event.endsAt).getTime();
    if (!Number.isFinite(eventStart) || !Number.isFinite(eventEnd)) continue;
    if (eventEnd <= start || eventStart >= end) continue;
    if (event.allDay) {
      allDay.push(event);
      continue;
    }
    const clipStart = Math.max(eventStart, start);
    const clipEnd = Math.min(eventEnd, end);
    if (clipEnd <= clipStart) continue;
    clipped.push({ ...event, start: clipStart, end: clipEnd });
  }

  clipped.sort((a, b) => a.start - b.start || a.end - b.end);

  const laneEnds: number[] = [];
  const placed: Array<(typeof clipped)[number] & { lane: number }> = [];
  for (const event of clipped) {
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= event.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(event.end);
    } else {
      laneEnds[lane] = event.end;
    }
    placed.push({ ...event, lane });
  }

  const laneCountById = new Map<string, number>();
  for (const event of placed) {
    let maxLane = event.lane;
    for (const other of placed) {
      if (overlaps(event.start, event.end, other.start, other.end)) {
        maxLane = Math.max(maxLane, other.lane);
      }
    }
    laneCountById.set(event.id, maxLane + 1);
  }

  const timed: PositionedInterval[] = placed.map((event) => {
    const minutesFromMidnight = (event.start - start) / 60_000;
    const durationMin = Math.max((event.end - event.start) / 60_000, 15);
    return {
      id: event.id,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      allDay: event.allDay,
      top: (minutesFromMidnight / 60) * HOUR_HEIGHT_PX,
      height: (durationMin / 60) * HOUR_HEIGHT_PX,
      lane: event.lane,
      laneCount: laneCountById.get(event.id) ?? 1,
    };
  });

  return { allDay, timed };
}

/** Termin behält seine Dauer, der Beginn liegt auf dem neuen Slot. */
export function shiftEventRange(
  startsAt: string,
  endsAt: string,
  nextStart: Date,
): { startsAt: string; endsAt: string } {
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  const duration = Number.isFinite(start) && Number.isFinite(end) ? Math.max(end - start, 15 * 60_000) : 30 * 60_000;
  return {
    startsAt: nextStart.toISOString(),
    endsAt: new Date(nextStart.getTime() + duration).toISOString(),
  };
}

/** Klick in die Tagesspalte → Beginn, auf 30 Minuten gerundet. */
export function slotFromOffsetY(offsetY: number, day: Date): Date {
  const minutes = Math.max(0, Math.min(24 * 60 - 30, Math.floor(offsetY / HOUR_HEIGHT_PX * 60)));
  const snapped = Math.floor(minutes / 30) * 30;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(snapped / 60), snapped % 60, 0, 0);
}
