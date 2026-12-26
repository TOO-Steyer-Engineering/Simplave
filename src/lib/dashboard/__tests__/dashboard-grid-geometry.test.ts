import { describe, expect, it } from "vitest";
import {
  canMountDashboardGrid,
  computeFilledCellHeight,
  computeMaxRows,
  remainingBoardHeight,
  findFirstFit,
  layoutExceedsMaxRow,
  packIntoViewport,
  rectsOverlap,
  shouldRelaxViewportLock,
  unplacedIdsFromLayout,
  type GridRect,
} from "@/lib/dashboard/dashboard-grid-geometry";
function rect(i: string, x: number, y: number, w: number, h: number): GridRect {
  return { i, x, y, w, h };
}

describe("computeMaxRows", () => {
  it("returns at least 1 for zero or tiny height", () => {
    expect(computeMaxRows(0)).toBe(1);
    expect(computeMaxRows(-10)).toBe(1);
  });

  it("fits one row in 72px", () => {
    expect(computeMaxRows(72)).toBe(1);
  });

  it("fits two rows in 160px", () => {
    expect(computeMaxRows(160)).toBe(2);
  });
});

describe("rectsOverlap", () => {
  it("treats a shared edge as free", () => {
    expect(rectsOverlap(rect("a", 0, 0, 3, 2), rect("b", 3, 0, 3, 2))).toBe(false);
    expect(rectsOverlap(rect("a", 0, 0, 3, 2), rect("b", 0, 2, 3, 2))).toBe(false);
  });

  it("detects interior overlap", () => {
    expect(rectsOverlap(rect("a", 0, 0, 4, 2), rect("b", 2, 0, 3, 2))).toBe(true);
  });
});

describe("findFirstFit", () => {
  it("places the first KPI at the top left of an empty board", () => {
    expect(findFirstFit([], 3, 1, 12, 8)).toEqual({ x: 0, y: 0 });
  });

  it("places the second 3x1 KPI beside the first", () => {
    const items = [rect("a", 0, 0, 3, 1)];
    expect(findFirstFit(items, 3, 1, 12, 8)).toEqual({ x: 3, y: 0 });
  });

  it("returns null when a full-width widget does not fit the remaining row", () => {
    const items = [rect("a", 0, 0, 12, 1)];
    expect(findFirstFit(items, 12, 2, 12, 2)).toBeNull();
  });

  it("treats maxRow 0 as unlimited and appends below occupied rows", () => {
    const items = [rect("a", 0, 0, 12, 2)];
    expect(findFirstFit(items, 12, 2, 12, 0)).toEqual({ x: 0, y: 2 });
  });

  it("ignores the resized widget when checking the same origin", () => {
    const items = [rect("self", 0, 0, 4, 2), rect("other", 6, 0, 3, 2)];
    expect(findFirstFit(items, 6, 2, 12, 8, "self")).toEqual({ x: 0, y: 0 });
  });
});

describe("layoutExceedsMaxRow", () => {
  it("allows a widget that ends exactly on maxRow", () => {
    expect(layoutExceedsMaxRow([rect("a", 0, 6, 3, 2)], 8)).toBe(false);
  });

  it("flags a widget that crosses maxRow", () => {
    expect(layoutExceedsMaxRow([rect("a", 0, 7, 3, 2)], 8)).toBe(true);
  });
});

describe("packIntoViewport", () => {
  it("packs in previous y then x order and never drops widgets", () => {
    const items = [
      rect("late", 0, 4, 12, 3),
      rect("early", 3, 0, 3, 1),
      rect("mid", 0, 0, 3, 1),
    ];
    const packed = packIntoViewport(items, 12, 3);
    expect(packed.map((w) => w.i)).toEqual(["mid", "early", "late"]);
    expect(packed).toHaveLength(3);
    expect(packed.find((w) => w.i === "mid")).toMatchObject({ placed: true, x: 0, y: 0 });
    expect(packed.find((w) => w.i === "early")).toMatchObject({ placed: true, x: 3, y: 0 });
    const late = packed.find((w) => w.i === "late");
    expect(late?.placed).toBe(false);
    expect(late?.x).toBe(0);
    expect(late?.y).toBe(4);
  });

  it("never leaves a placed widget past maxRow", () => {
    const packed = packIntoViewport(
      [rect("a", 0, 0, 6, 2), rect("b", 0, 8, 6, 3), rect("c", 0, 20, 12, 4)],
      12,
      5
    );
    for (const widget of packed.filter((item) => item.placed)) {
      expect(widget.y + widget.h).toBeLessThanOrEqual(5);
    }
  });
});

describe("canMountDashboardGrid", () => {
  it("waits for the desktop pack before mounting GridStack", () => {
    expect(canMountDashboardGrid(true, false)).toBe(false);
    expect(canMountDashboardGrid(true, true)).toBe(true);
    expect(canMountDashboardGrid(false, false)).toBe(true);
  });
});

describe("unplacedIdsFromLayout", () => {
  it("rebuilds the set from current geometry instead of only adding", () => {
    const items = [rect("fits", 0, 0, 3, 2), rect("old", 0, 10, 3, 2)];
    expect(unplacedIdsFromLayout(items, 8).sort()).toEqual(["old"]);
    expect(unplacedIdsFromLayout([{ ...items[1], y: 1 }], 8)).toEqual([]);
  });

  it("treats maxRow 0 as no overflow", () => {
    expect(unplacedIdsFromLayout([rect("a", 0, 40, 3, 2)], 0)).toEqual([]);
  });
});

describe("shouldRelaxViewportLock", () => {
  it("relaxes when widgets exist but none can be placed", () => {
    expect(shouldRelaxViewportLock(0, 6)).toBe(true);
    expect(shouldRelaxViewportLock(2, 6)).toBe(false);
    expect(shouldRelaxViewportLock(0, 0)).toBe(false);
  });
});

describe("computeFilledCellHeight", () => {
  it("uses cellHeight as the full GridStack row pitch so rows fill the canvas", () => {
    const height = 800;
    const rows = computeMaxRows(height);
    const cell = computeFilledCellHeight(height, rows);
    const used = rows * cell;
    expect(cell).toBeGreaterThanOrEqual(72);
    expect(used).toBeLessThanOrEqual(height);
    expect(height - used).toBeLessThan(rows);
  });
});

describe("remainingBoardHeight", () => {
  it("is the scrollport below the canvas top", () => {
    expect(remainingBoardHeight(900, 120)).toBe(780);
    expect(remainingBoardHeight(400, 500)).toBe(0);
    expect(remainingBoardHeight(0, 10)).toBe(0);
  });
});
