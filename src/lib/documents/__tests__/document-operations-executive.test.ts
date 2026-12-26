import { describe, it, expect } from "vitest";
import {
  buildOperationPortfolioSnapshot,
  summarizePortfolioHealth,
  compareLiveVsScenarioPortfolioState,
} from "../document-operations-executive-reporting";
import { buildExecutiveReasoningSummary, summarizePortfolioRiskDrivers, formatExecutiveDeltaNarrative } from "../document-operations-executive-explain";
import { mapToHeatSummary, mapToScenarioVsLiveRow } from "../document-operations-executive-view-model";

describe("document-operations-executive-reporting", () => {
  describe("buildOperationPortfolioSnapshot", () => {
    it("builds snapshot with metrics", () => {
      const out = buildOperationPortfolioSnapshot("ops", "day", "2026-01-01", "2026-01-02", { queueOpen: 10 });
      expect(out.scope).toBe("ops");
      expect((out.metrics as Record<string, number>).queueOpen).toBe(10);
    });
  });

  describe("summarizePortfolioHealth", () => {
    it("returns health slices from metrics", () => {
      const slices = summarizePortfolioHealth({ queueOpen: 5, breachCount: 0 });
      expect(slices).toHaveLength(2);
    });
  });

  describe("compareLiveVsScenarioPortfolioState", () => {
    it("computes deltas between live and scenario", () => {
      const deltas = compareLiveVsScenarioPortfolioState({ a: 10 }, { a: 12 });
      expect(deltas).toHaveLength(1);
      expect(deltas[0]!.delta).toBe(2);
    });
  });
});

describe("document-operations-executive-explain", () => {
  it("builds executive reasoning summary", () => {
    const slices = [{ dimension: "risk", value: 5, label: "r", severity: "warning" as const }];
    const out = buildExecutiveReasoningSummary(slices);
    expect(out.some((s) => s.includes("Warning"))).toBe(true);
  });

  it("formats delta narrative", () => {
    const deltas = [{ metric: "m1", live: 10, scenario: 12, delta: 2 }];
    const out = formatExecutiveDeltaNarrative(deltas);
    expect(out[0]).toContain("+2");
  });
});

describe("document-operations-executive-view-model", () => {
  it("maps to heat summary", () => {
    const slice = { dimension: "d1", value: 5, label: "l1", severity: "ok" as const };
    const out = mapToHeatSummary(slice);
    expect(out.dimension).toBe("d1");
    expect(out.value).toBe(5);
  });

  it("maps to scenario vs live row", () => {
    const d = { metric: "m1", live: 10, scenario: 12, delta: 2 };
    const out = mapToScenarioVsLiveRow(d);
    expect(out.deltaLabel).toContain("+2");
  });
});
