import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const stockSrc = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/inventory/stock/InventoryStockClient.tsx"),
  "utf8",
);
const headerSrc = readFileSync(
  join(process.cwd(), "src/components/ui/list-browse-page-header.tsx"),
  "utf8",
);
const toolsSrc = readFileSync(
  join(process.cwd(), "src/components/ui/list-browse-mobile-tools.tsx"),
  "utf8",
);

describe("Lagerbestand Handy-Scanner und Mengenanzeige", () => {
  it("aktiviert barcodeMode und schreibt Menge plus Lagerort auf die Handy-Karte", () => {
    expect(stockSrc).toContain("barcodeMode");
    expect(stockSrc).toContain("formatInventoryStockMobileLocationLine");
    expect(stockSrc).toContain("data-mobile-browse-value");
  });

  it("legt den Scanner-Button links von Filter & Export in der Zählzeile", () => {
    expect(headerSrc).toContain("scanAction");
    expect(headerSrc).toContain("InventoryBarcodeScanner");
    expect(toolsSrc).toContain("scanAction");
    expect(toolsSrc.indexOf("scanAction")).toBeLessThan(toolsSrc.indexOf("filterAndExport"));
  });
});
