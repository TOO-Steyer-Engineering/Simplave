import { describe, expect, it } from "vitest";

import {
  CURATED_TIMEZONES,
  formatTimezoneOptionLabel,
  listTimezoneSelectOptions,
} from "@/lib/regional/timezone-options";

const WINTER = new Date("2026-01-15T12:00:00Z");

describe("timezone-options", () => {
  it("includes Almaty and Berlin", () => {
    const ids = CURATED_TIMEZONES.map((z) => z.id);
    expect(ids).toContain("Asia/Almaty");
    expect(ids).toContain("Europe/Berlin");
  });

  it("sorts London before Berlin before Almaty before Auckland in winter", () => {
    const ids = listTimezoneSelectOptions("Europe/Berlin", "de", WINTER).map((o) => o.id);
    expect(ids.indexOf("Europe/London")).toBeLessThan(ids.indexOf("Europe/Berlin"));
    expect(ids.indexOf("Europe/Berlin")).toBeLessThan(ids.indexOf("Asia/Almaty"));
    expect(ids.indexOf("Asia/Almaty")).toBeLessThan(ids.indexOf("Pacific/Auckland"));
  });

  it("labels Almaty with UTC offset, city, and Kazakh country name in German", () => {
    const label = formatTimezoneOptionLabel("Asia/Almaty", "Almaty", "KZ", "de", WINTER);
    expect(label).toContain("UTC+05:00");
    expect(label).toContain("Almaty");
    expect(label).toMatch(/Kasachstan|Kazakhstan/);
  });

  it("prepends a stored zone that is not in the curated list", () => {
    const options = listTimezoneSelectOptions("Europe/Vienna", "de", WINTER);
    expect(options[0]?.id).toBe("Europe/Vienna");
    expect(options.some((o) => o.id === "Europe/Berlin")).toBe(true);
  });
});
