import { describe, expect, it } from "vitest";
import { buildInventoryCountCsv } from "../export-inventory-count-csv";
import type { InventoryStockCountLineRow, InventoryStockCountRow } from "../inventory-types";

describe("buildInventoryCountCsv", () => {
  it("erzeugt CSV mit BOM und Semikolon", () => {
    const count: InventoryStockCountRow = {
      id: "c1",
      warehouse_id: "w1",
      status: "in_progress",
      count_date: "2026-09-11",
      notes: null,
      completed_at: null,
      created_at: "2026-09-11",
      warehouses: { code: "WH1", name: "Hauptlager" },
    };
    const lines: InventoryStockCountLineRow[] = [
      {
        id: "l1",
        stock_count_id: "c1",
        article_id: "a1",
        expected_quantity: 10,
        counted_quantity: 8,
        notes: null,
        articles: {
          article_number: "ART-1",
          name: "Test; Artikel",
          unit: "Stk",
        },
      },
    ];
    const csv = buildInventoryCountCsv(count, lines, {
      warehouse: "Lager",
      countDate: "Stichtag",
      articleNumber: "Artikelnr.",
      name: "Name",
      unit: "Einheit",
      expected: "Soll",
      counted: "Ist",
      variance: "Diff",
    });
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Test; Artikel"');
    expect(csv).toContain("WH1 — Hauptlager");
    expect(csv).toContain("ART-1");
  });
});
