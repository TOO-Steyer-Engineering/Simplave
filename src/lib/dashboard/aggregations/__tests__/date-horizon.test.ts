import { describe, expect, it } from "vitest";
import { upcomingRange } from "@/lib/dashboard/aggregations/date-horizon";

describe("upcomingRange", () => {
  it("returns [today .. today+14] for the default horizon", () => {
    const { start, end } = upcomingRange(new Date("2026-07-13T09:00:00Z"));
    expect(start).toBe("2026-07-13");
    expect(end).toBe("2026-07-27");
  });

  it("honours a custom day count", () => {
    const { start, end } = upcomingRange(new Date("2026-07-13T00:00:00Z"), 7);
    expect(start).toBe("2026-07-13");
    expect(end).toBe("2026-07-20");
  });
});
