import { describe, expect, it } from "vitest";
import { A4_HEIGHT_PX, A4_WIDTH_PX, fitPreviewScale, packBlockHeights } from "@/lib/finance/letterhead-preview-fit";

describe("fitPreviewScale", () => {
  it("verkleinert eine A4-Seite, bis sie in die Fläche passt", () => {
    const scale = fitPreviewScale(A4_WIDTH_PX, A4_HEIGHT_PX / 2);
    expect(scale).toBeCloseTo(0.5, 5);
  });

  it("vergrößert die Seite nicht über die echte A4-Größe", () => {
    expect(fitPreviewScale(A4_WIDTH_PX * 2, A4_HEIGHT_PX * 2)).toBe(1);
  });
});

describe("packBlockHeights", () => {
  it("lässt eine Seite, wenn alles hineinpasst", () => {
    expect(packBlockHeights([20, 30, 40], 100)).toEqual([[0, 1, 2]]);
  });

  it("bricht auf die nächste Seite, sobald die Höhe nicht mehr reicht", () => {
    expect(packBlockHeights([40, 40, 40], 70)).toEqual([[0], [1], [2]]);
  });

  it("setzt einen einzelnen zu hohen Block auf eine eigene Seite", () => {
    expect(packBlockHeights([120, 20], 100)).toEqual([[0], [1]]);
  });
});
