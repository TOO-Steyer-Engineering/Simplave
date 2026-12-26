import { describe, expect, it } from "vitest";
import {
  calendarInviteCopy,
  resolveCalendarNotifyPermissionUserIds,
  shouldNotifyCalendarInvite,
} from "./calendar-invite-notify.js";

describe("shouldNotifyCalendarInvite", () => {
  it("only fires for new pending invites from someone else", () => {
    expect(
      shouldNotifyCalendarInvite({
        inserted: true,
        myResponse: "none",
        organizerAddress: "a@x",
        accountEmail: "b@x",
      }),
    ).toBe(true);
    expect(
      shouldNotifyCalendarInvite({
        inserted: true,
        myResponse: "none",
        organizerAddress: "a@x",
        accountEmail: "a@x",
      }),
    ).toBe(false);
  });
});

describe("calendarInviteCopy", () => {
  it("uses a german fallback subject", () => {
    expect(calendarInviteCopy(null).title).toBe("Neue Kalendereinladung");
  });
});

describe("resolveCalendarNotifyPermissionUserIds", () => {
  it("prefers calendar.read", () => {
    expect(
      resolveCalendarNotifyPermissionUserIds({
        calendarReadUserIds: ["c"],
        mailPermissionUserIds: ["m"],
      }),
    ).toEqual(["c"]);
  });
});
