import { describe, expect, it } from "vitest";

import { lineStructure } from "@/lib/finance/finance-line-item-totals";

describe("lineStructure", () => {
  it("summiert je Abschnitt und nummeriert nur Positionen", () => {
    const { subtotals, numbers } = lineStructure([
      { lineType: "heading", netMinor: 0 },
      { lineType: "item", netMinor: 100 },
      { lineType: "text", netMinor: 0 },
      { lineType: "item", netMinor: 250 },
      { lineType: "subtotal", netMinor: 0 },
      { lineType: "spacer", netMinor: 0 },
      { lineType: "heading", netMinor: 0 },
      { lineType: "item", netMinor: 40 },
      { lineType: "subtotal", netMinor: 0 },
    ]);
    expect([...subtotals.entries()]).toEqual([
      [4, 350],
      [8, 40],
    ]);
    expect([...numbers.entries()]).toEqual([
      [1, 1],
      [3, 2],
      [7, 3],
    ]);
  });
});
