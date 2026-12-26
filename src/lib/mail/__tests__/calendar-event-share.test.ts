import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  calendarEventShareHref,
  focusDateFromEventStart,
} from "@/lib/mail/calendar-event-share";

describe("calendarEventShareHref", () => {
  it("nutzt Routes.mail.event", () => {
    expect(Routes.mail.event("evt-1")).toBe("/dashboard/mail/calendar?event=evt-1");
    expect(calendarEventShareHref("https://simplave.example.com", "evt-1")).toBe(
      "https://simplave.example.com/dashboard/mail/calendar?event=evt-1",
    );
  });
});

describe("focusDateFromEventStart", () => {
  it("nimmt das lokale Kalenderdatum aus dem Start", () => {
    const focus = focusDateFromEventStart("2026-01-15T23:30:00.000Z");
    expect(focus.getHours()).toBe(0);
    expect(focus.getMinutes()).toBe(0);
    expect(focus.getFullYear()).toBe(new Date("2026-01-15T23:30:00.000Z").getFullYear());
    expect(focus.getMonth()).toBe(new Date("2026-01-15T23:30:00.000Z").getMonth());
    expect(focus.getDate()).toBe(new Date("2026-01-15T23:30:00.000Z").getDate());
  });
});
