import { describe, expect, it } from "vitest";
import {
  normalizeMonthRange,
  monthRangeToPeriodBounds,
  resolveBudgetVsActualPeriodBounds,
  resolveOptionalMonthRangeBounds,
} from "../finance-month-range";

describe("normalizeMonthRange", () => {
  it("nutzt Bis = Von wenn Bis fehlt", () => {
    expect(normalizeMonthRange("2026-03", "")).toEqual({
      monthFrom: "2026-03",
      monthTo: "2026-03",
    });
  });

  it("tauscht wenn Von > Bis", () => {
    expect(normalizeMonthRange("2026-06", "2026-01")).toEqual({
      monthFrom: "2026-01",
      monthTo: "2026-06",
    });
  });
});

describe("monthRangeToPeriodBounds", () => {
  it("liefert exklusives Ende nach letztem Monat", () => {
    expect(monthRangeToPeriodBounds("2026-01", "2026-03")).toEqual({
      periodStart: "2026-01-01",
      periodEndExclusive: "2026-04-01",
    });
  });
});

describe("resolveOptionalMonthRangeBounds", () => {
  it("liefert null ohne Von", () => {
    expect(resolveOptionalMonthRangeBounds("", "2026-01")).toBeNull();
  });
});

describe("resolveBudgetVsActualPeriodBounds", () => {
  it("ein Monat ohne yearMonthEnd", () => {
    expect(resolveBudgetVsActualPeriodBounds("2026-02")).toEqual({
      monthFrom: "2026-02",
      monthTo: "2026-02",
      periodStart: "2026-02-01",
      periodEndExclusive: "2026-03-01",
    });
  });
});
