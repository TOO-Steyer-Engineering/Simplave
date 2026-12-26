import { describe, expect, it } from "vitest";

import { breakFitsInside, suggestBreakStart } from "@/lib/hr/last-break";

describe("suggestBreakStart", () => {
  it("nimmt 12:00, wenn die Pause dort hineinpasst", () => {
    expect(suggestBreakStart("07:00", "16:00", 30)).toBe("12:00");
  });
  it("nimmt sonst die Mitte, auf 5 Minuten abgerundet", () => {
    expect(suggestBreakStart("13:00", "21:00", 30)).toBe("16:45");
    expect(suggestBreakStart("06:00", "11:07", 20)).toBe("08:20");
  });
  it("ohne Pause oder bei zu langer Pause kein Vorschlag", () => {
    expect(suggestBreakStart("07:00", "16:00", 0)).toBeNull();
    expect(suggestBreakStart("07:00", "07:20", 30)).toBeNull();
  });
});

describe("breakFitsInside", () => {
  it("prüft, ob die Pause in Von–Bis liegt", () => {
    expect(breakFitsInside("07:00", "16:00", "12:00", 30)).toBe(true);
    expect(breakFitsInside("07:00", "16:00", "15:45", 30)).toBe(false);
    expect(breakFitsInside("07:00", "16:00", "06:30", 30)).toBe(false);
  });
});
