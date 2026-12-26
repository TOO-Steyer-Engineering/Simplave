import { describe, expect, it } from "vitest";
import { buildPortfolioTimelineWindow } from "@/lib/projects/portfolio-timeline-window";
import { buildTimelineScaleOverview } from "@/lib/projects/timeline-scale-overview";

describe("buildTimelineScaleOverview", () => {
  it("behaelt Monats-Korn bei kurzen Fenstern", () => {
    const months = buildPortfolioTimelineWindow("2026-07", "2026-09")!.months;
    const overview = buildTimelineScaleOverview(months);
    expect(overview.grain).toBe("month");
    expect(overview.years.map((b) => b.key)).toEqual(["2026"]);
    expect(overview.quarters.map((b) => b.key)).toEqual(["2026-Q3"]);
  });

  it("wechselt auf Jahr+Quartal wenn zwoelf Monate nicht lesbar waeren", () => {
    const months = buildPortfolioTimelineWindow("2026-02", "2027-01")!.months;
    const overview = buildTimelineScaleOverview(months);
    expect(months.map((m) => m.key)).toEqual([
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
    expect(overview.grain).toBe("quarter");
    expect(overview.years.map((b) => b.key)).toEqual(["2026", "2027"]);
    expect(overview.quarters.map((b) => b.key)).toEqual([
      "2026-Q1",
      "2026-Q2",
      "2026-Q3",
      "2026-Q4",
      "2027-Q1",
    ]);
    expect(overview.years[0].leftPct).toBe(0);
    const lastYear = overview.years[1];
    expect(lastYear.leftPct + lastYear.widthPct).toBeCloseTo(100, 5);
  });

  it("faellt auf Jahres-Korn zurueck wenn Quartale zu viele waeren", () => {
    const months = buildPortfolioTimelineWindow("2024-01", "2026-12")!.months;
    const overview = buildTimelineScaleOverview(months);
    expect(overview.grain).toBe("year");
    expect(overview.years.map((b) => b.key)).toEqual(["2024", "2025", "2026"]);
    expect(overview.quarters.length).toBeGreaterThan(8);
  });
});
