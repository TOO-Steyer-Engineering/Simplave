import { describe, expect, it } from "vitest";
import {
  articlesBelowMinAcrossWarehouses,
  countLineMatchesSearch,
  formatInventoryStockMobileLocationLine,
  inventoryCountLineMatchesProgress,
  quantityAfterTransfer,
  stockLevelBelowMinUsingArticleTotal,
} from "../inventory-browse-filters";
import type { InventoryStockCountLineRow, InventoryStockLevelRow } from "../inventory-types";

function row(
  articleNumber: string,
  onHand: number,
  reserved: number,
  min: number,
  warehouse = "A",
): InventoryStockLevelRow {
  return {
    id: `${articleNumber}-${warehouse}`,
    article_id: articleNumber,
    warehouse_id: warehouse,
    quantity_on_hand: onHand,
    quantity_reserved: reserved,
    articles: { article_number: articleNumber, name: articleNumber, min_stock_level: min },
    warehouses: { code: warehouse, name: warehouse },
  } as InventoryStockLevelRow;
}

describe("articlesBelowMinAcrossWarehouses", () => {
  it("alerts on the company-wide sum, not a single warehouse row", () => {
    const rows = [row("A-1", 4, 0, 10, "WH1"), row("A-1", 8, 0, 10, "WH2")];
    expect(articlesBelowMinAcrossWarehouses(rows)).toHaveLength(0);

    const below = articlesBelowMinAcrossWarehouses([row("A-1", 4, 0, 10, "WH1"), row("A-1", 2, 0, 10, "WH2")]);
    expect(below).toHaveLength(1);
    expect(below[0]?.available).toBe(6);
    expect(below[0]?.minStock).toBe(10);
    expect(below[0]?.articleId).toBe("A-1");
  });
});

describe("stockLevelBelowMinUsingArticleTotal", () => {
  it("does not flag a warehouse row when the article total still covers min stock", () => {
    const rows = [row("A-1", 4, 0, 10, "WH1"), row("A-1", 8, 0, 10, "WH2")];
    expect(stockLevelBelowMinUsingArticleTotal(rows[0]!, rows)).toBe(false);
    expect(stockLevelBelowMinUsingArticleTotal(rows[1]!, rows)).toBe(false);
  });

  it("flags every warehouse row of an article whose total is below min stock", () => {
    const rows = [row("A-1", 4, 0, 10, "WH1"), row("A-1", 2, 0, 10, "WH2")];
    expect(stockLevelBelowMinUsingArticleTotal(rows[0]!, rows)).toBe(true);
  });
});

describe("quantityAfterTransfer", () => {
  it("subtracts at source and adds at destination", () => {
    expect(quantityAfterTransfer(10, 3, "from")).toBe(7);
    expect(quantityAfterTransfer(2, 3, "to")).toBe(5);
  });

  it("does not show a negative source stock", () => {
    expect(quantityAfterTransfer(0, 1, "from")).toBe(0);
  });
});

describe("countLineMatchesSearch", () => {
  const line = {
    articles: { article_number: "A-100", name: "Schraube", barcode: "4012345678901" },
  } as InventoryStockCountLineRow;

  it("matcht exakten Barcode", () => {
    expect(countLineMatchesSearch(line, "4012345678901")).toBe(true);
    expect(countLineMatchesSearch(line, " 4012345678901 ")).toBe(true);
  });

  it("matcht Artikelnummer und Name", () => {
    expect(countLineMatchesSearch(line, "a-100")).toBe(true);
    expect(countLineMatchesSearch(line, "schraub")).toBe(true);
  });
});

describe("inventoryCountLineMatchesProgress", () => {
  it("filtert ungezählte und gezählte Zeilen", () => {
    expect(inventoryCountLineMatchesProgress({ counted_quantity: null }, "uncounted")).toBe(true);
    expect(inventoryCountLineMatchesProgress({ counted_quantity: 2 }, "uncounted")).toBe(false);
    expect(inventoryCountLineMatchesProgress({ counted_quantity: 2 }, "counted")).toBe(true);
    expect(inventoryCountLineMatchesProgress({ counted_quantity: null }, "counted")).toBe(false);
  });
});

describe("formatInventoryStockMobileLocationLine", () => {
  it("stellt Menge vor den Lagerort", () => {
    expect(
      formatInventoryStockMobileLocationLine({
        warehouseName: "Baustellenlager Klinikum Eppendorf",
        quantityOnHand: 50,
        quantityReserved: 0,
        unit: "Stk",
        availableLabel: "Frei",
      }),
    ).toBe("50 Stk · Baustellenlager Klinikum Eppendorf");
  });

  it("zeigt freie Menge wenn reserviert ist", () => {
    expect(
      formatInventoryStockMobileLocationLine({
        warehouseName: "Hauptlager",
        quantityOnHand: 50,
        quantityReserved: 8,
        unit: "kg",
        availableLabel: "Frei",
      }),
    ).toBe("42 Frei · 50 kg · Hauptlager");
  });
});
