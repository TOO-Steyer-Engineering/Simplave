/**
 * OPS_OPTIONAL_VIS_02: Tests for chart/visual input shaping,
 * fallback summary generation, and comparison correctness.
 */

import {
  buildTrendSeries,
  buildHealthScorecards,
  buildScenarioComparisonVisuals,
  buildDependencyAdjacencyView,
  buildRiskProgressVisuals,
} from "../document-operations-visualization";
import {
  mapToScorecardWidget,
  mapToTrendWidget,
  mapToScenarioComparison,
  mapToDependencyView,
  mapToRiskProgress,
} from "../document-operations-visualization-view-model";

describe("document-operations-visualization", () => {
  describe("buildTrendSeries", () => {
    it("sorts data points by period", () => {
      const pts = [
        { period: "2024-03", value: 10 },
        { period: "2024-01", value: 5 },
        { period: "2024-02", value: 8 },
      ];
      const s = buildTrendSeries(pts, "id1", "Label");
      expect(s.dataPoints[0]!.period).toBe("2024-01");
      expect(s.dataPoints[2]!.period).toBe("2024-03");
    });
  });

  describe("buildHealthScorecards", () => {
    it("maps health slices to scorecard items", () => {
      const slices = [
        { dimension: "a", value: 80, label: "A", severity: "ok" as const },
        { dimension: "b", value: 40, label: "B", severity: "critical" as const },
      ];
      const items = buildHealthScorecards(slices);
      expect(items).toHaveLength(2);
      expect(items[0]!.severity).toBe("ok");
      expect(items[1]!.severity).toBe("critical");
    });

    it("adds health indices when provided", () => {
      const slices: Array<{ dimension: string; value: number; label: string; severity: "ok" | "warning" | "critical" }> = [];
      const indices = [{ domain: "x", score: 70, weight: 1, label: "X" }];
      const items = buildHealthScorecards(slices, indices);
      expect(items).toHaveLength(1);
      expect(items[0]!.dimension).toBe("x");
      expect(items[0]!.severity).toBe("warning");
    });
  });

  describe("buildScenarioComparisonVisuals", () => {
    it("computes delta correctly", () => {
      const items = buildScenarioComparisonVisuals({ a: 10, b: 20 }, { a: 15, b: 18 });
      expect(items.find((i) => i.dimension === "a")!.delta).toBe(5);
      expect(items.find((i) => i.dimension === "b")!.delta).toBe(-2);
    });
  });

  describe("buildDependencyAdjacencyView", () => {
    it("maps dependencies to adjacency items", () => {
      const deps = [
        { sourceDocumentId: "s1", targetDocumentId: "t1", dependencyType: "blocks", dependencyStatus: "open" },
      ];
      const out = buildDependencyAdjacencyView(deps);
      expect(out).toHaveLength(1);
      expect(out[0]!.sourceId).toBe("s1");
      expect(out[0]!.targetId).toBe("t1");
    });
  });

  describe("buildRiskProgressVisuals", () => {
    it("computes progress percent", () => {
      const items = buildRiskProgressVisuals([
        { id: "1", label: "A", totalCount: 10, completedCount: 3 },
      ]);
      expect(items[0]!.progressPercent).toBe(30);
    });
  });

  describe("view-model mapping", () => {
    it("mapToScorecardWidget includes fallback summary", () => {
      const vm = mapToScorecardWidget([
        { dimension: "x", value: 1, label: "X", severity: "ok" },
      ]);
      expect(vm.fallbackSummary.items).toHaveLength(1);
    });

    it("mapToScenarioComparison fallback has delta", () => {
      const vm = mapToScenarioComparison({ a: 10 }, { a: 12 });
      expect(vm.fallbackSummary.items[0]!.value).toContain("2");
    });

    it("mapToRiskProgress fallback has percent", () => {
      const vm = mapToRiskProgress([{ id: "1", label: "A", totalCount: 4, completedCount: 2 }]);
      expect(vm.fallbackSummary.items[0]!.value).toBe("50%");
    });
  });
});
