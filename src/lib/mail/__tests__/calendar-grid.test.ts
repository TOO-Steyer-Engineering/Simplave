import { describe, expect, it } from "vitest";

import {
  formatTimeZoneLabel,
  isoWeekNumber,
  layoutDayEvents,
  shiftEventRange,
  slotFromOffsetY,
  HOUR_HEIGHT_PX,
} from "@/lib/mail/calendar-grid";
import { filterEventsByHiddenCalendars } from "@/lib/mail/calendar-visibility";
import { parseIcsEvents } from "@/lib/mail/ics-parse";
import { isBlockedCalendarHost } from "@/lib/mail/ics-url";

describe("shiftEventRange", () => {
  it("behält die Dauer und setzt den neuen Beginn", () => {
    const shifted = shiftEventRange(
      "2026-09-24T08:00:00.000Z",
      "2026-09-24T09:30:00.000Z",
      new Date("2026-09-25T10:00:00.000Z"),
    );
    expect(shifted.startsAt).toBe("2026-09-25T10:00:00.000Z");
    expect(shifted.endsAt).toBe("2026-09-25T11:30:00.000Z");
  });
});

describe("isoWeekNumber", () => {
  it("zählt den 23. September 2026 als Woche 39", () => {
    expect(isoWeekNumber(new Date(2026, 8, 23))).toBe(39);
  });
});

describe("formatTimeZoneLabel", () => {
  it("formatiert volle Stunden ohne Minuten", () => {
    const date = new Date("2026-09-23T12:00:00.000Z");
    const label = formatTimeZoneLabel(date);
    expect(label.startsWith("GMT")).toBe(true);
  });
});

describe("layoutDayEvents", () => {
  const day = new Date(2026, 8, 23);

  it("legt überlappende Termine nebeneinander", () => {
    const { timed, allDay } = layoutDayEvents(
      [
        {
          id: "a",
          startsAt: "2026-09-23T09:00:00",
          endsAt: "2026-09-23T10:00:00",
          allDay: false,
        },
        {
          id: "b",
          startsAt: "2026-09-23T09:30:00",
          endsAt: "2026-09-23T11:00:00",
          allDay: false,
        },
        {
          id: "c",
          startsAt: "2026-09-23T00:00:00",
          endsAt: "2026-09-24T00:00:00",
          allDay: true,
        },
      ],
      day,
    );
    expect(allDay.map((event) => event.id)).toEqual(["c"]);
    const a = timed.find((event) => event.id === "a");
    const b = timed.find((event) => event.id === "b");
    expect(a?.lane).toBe(0);
    expect(b?.lane).toBe(1);
    expect(a?.laneCount).toBe(2);
    expect(b?.laneCount).toBe(2);
    expect(a?.top).toBe(9 * HOUR_HEIGHT_PX);
    expect(a?.height).toBe(HOUR_HEIGHT_PX);
  });
});

describe("slotFromOffsetY", () => {
  it("rundet auf 30 Minuten", () => {
    const slot = slotFromOffsetY(9.6 * HOUR_HEIGHT_PX, new Date(2026, 8, 23));
    expect(slot.getHours()).toBe(9);
    expect(slot.getMinutes()).toBe(30);
  });
});

describe("filterEventsByHiddenCalendars", () => {
  it("blendet nur Termine ausgeblendeter Kalender aus", () => {
    const events = [
      { id: "1", calendar_id: "hidden" },
      { id: "2", calendar_id: "shown" },
      { id: "3", calendar_id: null },
    ];
    expect(filterEventsByHiddenCalendars(events, new Set(["hidden"])).map((event) => event.id)).toEqual(["2", "3"]);
  });
});

describe("parseIcsEvents", () => {
  it("liest ganztägige und zeitgebundene VEVENT", () => {
    const events = parseIcsEvents(`BEGIN:VCALENDAR
BEGIN:VEVENT
UID:all-day
SUMMARY:Feiertag
DTSTART;VALUE=DATE:20260923
DTEND;VALUE=DATE:20260924
END:VEVENT
BEGIN:VEVENT
UID:meet
SUMMARY:Besprechung
LOCATION:Hof
DTSTART:20260923T090000Z
DTEND:20260923T100000Z
END:VEVENT
END:VCALENDAR`);
    expect(events).toHaveLength(2);
    expect(events[0]?.allDay).toBe(true);
    expect(events[0]?.summary).toBe("Feiertag");
    expect(events[1]?.location).toBe("Hof");
    expect(events[1]?.startsAt?.toISOString()).toBe("2026-09-23T09:00:00.000Z");
  });
});

describe("isBlockedCalendarHost", () => {
  it("blockt Loopback und private Netze", () => {
    expect(isBlockedCalendarHost("127.0.0.1")).toBe(true);
    expect(isBlockedCalendarHost("10.1.2.3")).toBe(true);
    expect(isBlockedCalendarHost("192.168.1.8")).toBe(true);
    expect(isBlockedCalendarHost("localhost")).toBe(true);
    expect(isBlockedCalendarHost("calendar.example.com")).toBe(false);
  });
});
