import { describe, expect, it } from "vitest";

import {
  buildCalendarDeltaUrl,
  defaultCalendarViewWindow,
  graphCalendarColor,
  isIncompleteGraphEvent,
  mapGraphCalendarDeltaItems,
  mapGraphEventToRemote,
  parseGraphDateTime,
  toGraphEventPayload,
} from "./graph-calendar.js";

describe("defaultCalendarViewWindow", () => {
  it("spans roughly 6 months back and 18 forward", () => {
    const now = new Date("2026-08-06T12:00:00.000Z");
    const w = defaultCalendarViewWindow(now);
    expect(w.startDateTime.startsWith("2026-02-")).toBe(true);
    expect(w.endDateTime.startsWith("2028-02-")).toBe(true);
  });
});

describe("buildCalendarDeltaUrl", () => {
  it("reuses absolute sync tokens", () => {
    expect(buildCalendarDeltaUrl("/me", "https://graph.microsoft.com/v1.0/me/calendarView/delta?$deltatoken=x")).toBe(
      "https://graph.microsoft.com/v1.0/me/calendarView/delta?$deltatoken=x",
    );
  });

  it("builds initial calendarView/delta URL", () => {
    const url = buildCalendarDeltaUrl("/me", null, new Date("2026-08-06T12:00:00.000Z"));
    expect(url).toContain("/me/calendarView/delta?");
    expect(url).toContain("startDateTime=");
    expect(url).toContain("endDateTime=");
    expect(url).not.toContain("$select=");
  });

  it("baut die Delta-URL eines bestimmten Kalenders", () => {
    const url = buildCalendarDeltaUrl("/me", null, new Date("2026-08-06T12:00:00.000Z"), "calendars/abc/calendarView");
    expect(url).toContain("/me/calendars/abc/calendarView/delta?");
  });
});

describe("graphCalendarColor", () => {
  it("bevorzugt hexColor und mappt Outlook-Presets", () => {
    expect(graphCalendarColor("lightBlue", "#107C10")).toBe("#107C10");
    expect(graphCalendarColor("lightGreen", null)).toBe("#107C10");
  });
});

describe("parseGraphDateTime", () => {
  it("parses UTC dateTime", () => {
    expect(parseGraphDateTime({ dateTime: "2026-08-06T09:00:00.0000000", timeZone: "UTC" })?.toISOString()).toBe(
      "2026-08-06T09:00:00.000Z",
    );
  });

  it("parses already-offset values", () => {
    expect(parseGraphDateTime({ dateTime: "2026-08-06T09:00:00Z", timeZone: "UTC" })?.toISOString()).toBe(
      "2026-08-06T09:00:00.000Z",
    );
  });
});

describe("mapGraphEventToRemote", () => {
  it("maps a Graph event", () => {
    const remote = mapGraphEventToRemote({
      id: "e1",
      iCalUId: "uid-1",
      subject: "Standup",
      body: { contentType: "html", content: "<p>Hi</p>" },
      location: { displayName: "Room A" },
      start: { dateTime: "2026-08-06T09:00:00.0000000", timeZone: "UTC" },
      end: { dateTime: "2026-08-06T09:30:00.0000000", timeZone: "UTC" },
      isAllDay: false,
      isCancelled: false,
      organizer: { emailAddress: { address: "boss@contoso.com", name: "Boss" } },
      responseStatus: { response: "accepted" },
      reminderMinutesBeforeStart: 15,
      attendees: [
        {
          type: "required",
          status: { response: "accepted" },
          emailAddress: { address: "me@contoso.com", name: "Me" },
        },
      ],
    });
    expect(remote).toMatchObject({
      providerEventId: "e1",
      icalUid: "uid-1",
      subject: "Standup",
      location: "Room A",
      onlineMeetingUrl: null,
      allDay: false,
      status: "confirmed",
      myResponse: "accepted",
      organizerAddress: "boss@contoso.com",
      reminderMinutes: 15,
    });
    expect(remote?.attendees).toHaveLength(1);
  });
  it("extracts Teams join URL from onlineMeeting", () => {
    const remote = mapGraphEventToRemote({
      id: "e2",
      subject: "Call",
      start: { dateTime: "2026-08-06T09:00:00.0000000", timeZone: "UTC" },
      end: { dateTime: "2026-08-06T09:30:00.0000000", timeZone: "UTC" },
      onlineMeeting: { joinUrl: "https://teams.microsoft.com/l/meetup-join/abc" },
    });
    expect(remote?.onlineMeetingUrl).toBe("https://teams.microsoft.com/l/meetup-join/abc");
  });
});

describe("isIncompleteGraphEvent", () => {
  it("detects delta stubs without subject", () => {
    expect(
      isIncompleteGraphEvent({
        id: "stub",
        start: { dateTime: "2026-08-06T10:00:00.0000000", timeZone: "UTC" },
        end: { dateTime: "2026-08-06T11:00:00.0000000", timeZone: "UTC" },
      }),
    ).toBe(true);
    expect(isIncompleteGraphEvent({ id: "ok", subject: "Meet" })).toBe(false);
    expect(isIncompleteGraphEvent({ id: "gone", "@removed": { reason: "deleted" } })).toBe(false);
  });
});

describe("mapGraphCalendarDeltaItems", () => {
  it("maps removals and updates", () => {
    const changes = mapGraphCalendarDeltaItems([
      { id: "gone", "@removed": { reason: "deleted" } },
      {
        id: "keep",
        subject: "X",
        start: { dateTime: "2026-08-06T10:00:00.0000000", timeZone: "UTC" },
        end: { dateTime: "2026-08-06T11:00:00.0000000", timeZone: "UTC" },
      },
    ]);
    expect(changes).toEqual([
      { kind: "deleted", providerEventId: "gone" },
      expect.objectContaining({ kind: "updated", event: expect.objectContaining({ providerEventId: "keep" }) }),
    ]);
  });
});

describe("toGraphEventPayload", () => {
  it("includes attendees only when invitations requested", () => {
    const base = {
      subject: "Meet",
      startsAt: new Date("2026-08-06T10:00:00.000Z"),
      endsAt: new Date("2026-08-06T11:00:00.000Z"),
      attendees: [{ address: "a@b.com", name: "A" }],
    };
    expect(toGraphEventPayload({ ...base, sendInvitations: false }).attendees).toBeUndefined();
    expect(toGraphEventPayload({ ...base, sendInvitations: true }).attendees).toHaveLength(1);
    expect(toGraphEventPayload({ ...base, isOnlineMeeting: true }).isOnlineMeeting).toBe(true);
    expect(toGraphEventPayload({ ...base, isOnlineMeeting: true }).onlineMeetingProvider).toBe(
      "teamsForBusiness",
    );
  });
});
