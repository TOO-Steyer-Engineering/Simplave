import { describe, expect, it } from "vitest";
import {
  defaultTimelineMonths,
  portfolioTimelineUrl,
  resolveTimelineMonths,
  PORTFOLIO_TIMELINE_PATH,
} from "./portfolio-timeline-url";

const TODAY = new Date(2026, 6, 26); // 26. Juli 2026

describe("defaultTimelineMonths", () => {
  it("spannt vom Vorvormonat bis neun Monate voraus", () => {
    expect(defaultTimelineMonths(TODAY)).toEqual({ from: "2026-05", to: "2027-04" });
  });

  it("rechnet über den Jahreswechsel", () => {
    expect(defaultTimelineMonths(new Date(2026, 0, 15))).toEqual({
      from: "2025-11",
      to: "2026-10",
    });
  });
});

describe("resolveTimelineMonths", () => {
  it("übernimmt gültige Parameter", () => {
    expect(resolveTimelineMonths({ from: "2026-01", to: "2026-06" }, TODAY)).toEqual({
      from: "2026-01",
      to: "2026-06",
    });
  });

  it("fällt bei ungültigen oder verdrehten Werten auf den Standard zurück", () => {
    expect(resolveTimelineMonths({ from: "Juli", to: "2026-06" }, TODAY)).toEqual(
      defaultTimelineMonths(TODAY),
    );
    expect(resolveTimelineMonths({ from: "2026-06", to: "2026-01" }, TODAY)).toEqual(
      defaultTimelineMonths(TODAY),
    );
    expect(resolveTimelineMonths({}, TODAY)).toEqual(defaultTimelineMonths(TODAY));
  });

  it("fällt zurück, wenn nur from gesetzt ist", () => {
    expect(resolveTimelineMonths({ from: "2026-01" }, TODAY)).toEqual(
      defaultTimelineMonths(TODAY),
    );
  });

  it("fällt zurück, wenn nur to gesetzt ist", () => {
    expect(resolveTimelineMonths({ to: "2026-06" }, TODAY)).toEqual(
      defaultTimelineMonths(TODAY),
    );
  });
});

describe("portfolioTimelineUrl", () => {
  it("lässt den Standard aus der URL weg", () => {
    expect(portfolioTimelineUrl({}, TODAY)).toBe(PORTFOLIO_TIMELINE_PATH);
  });

  it("schreibt abweichende Zeiträume in die URL", () => {
    expect(portfolioTimelineUrl({ from: "2026-01", to: "2026-06" }, TODAY)).toBe(
      `${PORTFOLIO_TIMELINE_PATH}?from=2026-01&to=2026-06`,
    );
  });
});
