import { describe, expect, it } from "vitest";
import { computeWorkedMs, formatDurationMs } from "@/lib/hr/punch-clock-utils";

describe("punch-clock-utils", () => {
  it("sums worked time excluding breaks", () => {
    const segments = [
      {
        segment_type: "INTERNAL" as const,
        started_at: "2026-07-13T08:00:00Z",
        ended_at: "2026-07-13T09:00:00Z",
      },
      {
        segment_type: "BREAK" as const,
        started_at: "2026-07-13T09:00:00Z",
        ended_at: "2026-07-13T09:30:00Z",
      },
      {
        segment_type: "PROJECT" as const,
        started_at: "2026-07-13T09:30:00Z",
        ended_at: "2026-07-13T11:00:00Z",
      },
    ];
    expect(formatDurationMs(computeWorkedMs(segments))).toBe("02:30");
  });

  it("formats durations as hh:mm", () => {
    expect(formatDurationMs(90 * 60_000)).toBe("01:30");
    expect(formatDurationMs(5 * 60_000)).toBe("00:05");
  });
});
