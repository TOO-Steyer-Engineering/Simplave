import { describe, expect, it } from "vitest";
import {
  ORG_CHART_NATIVE_SCALE,
  computeOrgChartPlacement,
} from "../org-chart-viewport";

describe("computeOrgChartPlacement", () => {
  it("native bleibt bei Scale 1, auch wenn der Baum in den Viewport passen würde", () => {
    const next = computeOrgChartPlacement({
      viewportWidth: 1400,
      viewportHeight: 1000,
      contentWidth: 700,
      contentHeight: 400,
      padding: 12,
      mode: "native",
      maxFitScale: 2,
    });
    expect(next?.scale).toBe(ORG_CHART_NATIVE_SCALE);
    expect(next?.x).toBe((1400 - 700) / 2);
    expect(next?.y).toBe(12);
  });

  it("fit skaliert den Baum in den Viewport", () => {
    const next = computeOrgChartPlacement({
      viewportWidth: 800,
      viewportHeight: 400,
      contentWidth: 1600,
      contentHeight: 800,
      padding: 0,
      mode: "fit",
      maxFitScale: 2,
    });
    expect(next?.scale).toBe(0.5);
  });
});
