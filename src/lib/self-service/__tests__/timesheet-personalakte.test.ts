import { describe, expect, it } from "vitest";
import {
  buildTimesheetPersonalakteNote,
  buildTimesheetPersonalakteTitle,
} from "@/lib/self-service/timesheet-personalakte";

describe("buildTimesheetPersonalakteTitle", () => {
  it("baut Titel mit Monat und Version", () => {
    expect(
      buildTimesheetPersonalakteTitle({
        periodYear: 2026,
        periodMonth: 9,
        scope: "customer",
        customerName: "Kunde A",
        version: 2,
      }),
    ).toBe("Stundenzettel 2026-09 · Kunde A · v2");
  });

  it("nutzt Monat-Label bei month-scope", () => {
    expect(
      buildTimesheetPersonalakteTitle({
        periodYear: 2026,
        periodMonth: 9,
        scope: "month",
        customerName: null,
        version: 1,
      }),
    ).toBe("Stundenzettel 2026-09 · Monat · v1");
  });
});

describe("buildTimesheetPersonalakteNote", () => {
  it("schreibt timesheet_id", () => {
    expect(buildTimesheetPersonalakteNote("abc-123")).toBe("timesheet_id=abc-123");
  });
});
