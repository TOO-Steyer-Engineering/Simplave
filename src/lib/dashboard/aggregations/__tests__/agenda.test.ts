import { describe, expect, it } from "vitest";
import { normalizeAgendaEvents } from "@/lib/dashboard/aggregations/agenda";

describe("normalizeAgendaEvents", () => {
  it("filters, sorts ascending, defaults and limits", () => {
    const out = normalizeAgendaEvents(
      [
        { id: "b", subject: "B", starts_at: "2026-07-15T10:00:00Z" },
        { id: "x", subject: "no start" },
        { id: "a", subject: " A ", starts_at: "2026-07-14T09:00:00Z", location: "Room 1" },
      ],
      5,
    );
    expect(out).toEqual([
      { id: "a", subject: "A", starts_at: "2026-07-14T09:00:00Z", ends_at: null, all_day: false, location: "Room 1" },
      { id: "b", subject: "B", starts_at: "2026-07-15T10:00:00Z", ends_at: null, all_day: false, location: null },
    ]);
  });

  it("respects the limit", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ id: String(i), starts_at: `2026-07-${10 + i}T00:00:00Z` }));
    expect(normalizeAgendaEvents(rows, 3)).toHaveLength(3);
  });
});
