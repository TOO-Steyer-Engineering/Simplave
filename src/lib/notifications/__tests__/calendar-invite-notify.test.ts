import { describe, expect, it } from "vitest";
import {
  calendarInviteCopy,
  resolveCalendarNotifyPermissionUserIds,
  shouldNotifyCalendarInvite,
} from "@/lib/notifications/calendar-invite-notify";

describe("shouldNotifyCalendarInvite", () => {
  it("nur bei neuem Event mit ausstehender Antwort und fremdem Organizer", () => {
    expect(
      shouldNotifyCalendarInvite({
        inserted: true,
        myResponse: "none",
        organizerAddress: "chef@firma.de",
        accountEmail: "ich@firma.de",
      }),
    ).toBe(true);
    expect(
      shouldNotifyCalendarInvite({
        inserted: false,
        myResponse: "none",
        organizerAddress: "chef@firma.de",
        accountEmail: "ich@firma.de",
      }),
    ).toBe(false);
    expect(
      shouldNotifyCalendarInvite({
        inserted: true,
        myResponse: "accepted",
        organizerAddress: "chef@firma.de",
        accountEmail: "ich@firma.de",
      }),
    ).toBe(false);
    expect(
      shouldNotifyCalendarInvite({
        inserted: true,
        myResponse: "organizer",
        organizerAddress: "ich@firma.de",
        accountEmail: "ich@firma.de",
      }),
    ).toBe(false);
    expect(
      shouldNotifyCalendarInvite({
        inserted: true,
        myResponse: "needsAction",
        organizerAddress: "Chef <ich@firma.de>",
        accountEmail: "ich@firma.de",
      }),
    ).toBe(false);
  });
});

describe("calendarInviteCopy", () => {
  it("fällt auf Platzhalter zurück", () => {
    expect(calendarInviteCopy(null)).toEqual({
      title: "Neue Kalendereinladung",
      body: "(kein Betreff)",
    });
  });
});

describe("resolveCalendarNotifyPermissionUserIds", () => {
  it("nimmt calendar.read, sonst Mail-Rechte", () => {
    expect(
      resolveCalendarNotifyPermissionUserIds({
        calendarReadUserIds: ["c1"],
        mailPermissionUserIds: ["m1"],
      }),
    ).toEqual(["c1"]);
    expect(
      resolveCalendarNotifyPermissionUserIds({
        calendarReadUserIds: [],
        mailPermissionUserIds: ["m1", "m2"],
      }),
    ).toEqual(["m1", "m2"]);
  });
});
