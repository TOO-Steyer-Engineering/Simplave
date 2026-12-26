import { describe, expect, it } from "vitest";
import {
  computeBreakdownPopupAvailableHeight,
  computeBreakdownPopupPosition,
} from "@/lib/finance/finance-row-breakdown-hover-position";

const anchor = {
  top: 200,
  bottom: 232,
  left: 100,
  right: 500,
  width: 400,
  height: 32,
  x: 100,
  y: 200,
  toJSON: () => ({}),
} as DOMRect;

describe("computeBreakdownPopupAvailableHeight", () => {
  it("subtracts row gap and viewport margin from space below", () => {
    const height = computeBreakdownPopupAvailableHeight(anchor, "below");
    // jsdom / browser: innerHeight - bottom - ROW_GAP(8) - VIEWPORT_MARGIN(8)
    if (typeof window !== "undefined") {
      expect(height).toBe(window.innerHeight - 232 - 8 - 8);
    } else {
      expect(height).toBe(600);
    }
  });
});

describe("computeBreakdownPopupPosition", () => {
  it("anchors below the row by default", () => {
    const pos = computeBreakdownPopupPosition(anchor);
    expect(pos.transformClass).toBe("below");
    expect(pos.top).toBe(232 + 8);
    expect(pos.left).toBe(100 + 400 / 2);
  });
});
