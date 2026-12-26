import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const clientSrc = readFileSync(join(dir, "..", "InventoryOverviewClient.tsx"), "utf8");
const articlesSrc = readFileSync(
  join(dir, "..", "articles", "InventoryArticlesClient.tsx"),
  "utf8",
);
const stockSrc = readFileSync(join(dir, "..", "stock", "InventoryStockClient.tsx"), "utf8");
const countsSrc = readFileSync(join(dir, "..", "counts", "InventoryCountsClient.tsx"), "utf8");

describe("Lager-Überblick verlinkt auf Datensätze", () => {
  it("niedriger Bestand führt zum Artikel, nicht zur Bestandsliste", () => {
    expect(clientSrc).toContain("inventoryArticleHref");
    expect(clientSrc).toContain("row.articleId");
    expect(clientSrc).toContain("inventoryArticleHref(row.articleId)");
  });

  it("Lagerzeile führt zum Bestand dieses Lagers", () => {
    expect(clientSrc).toContain("inventoryStockWarehouseHref");
    expect(clientSrc).toContain("row.warehouseId");
  });

  it("Inventurzeile führt zur konkreten Zählung", () => {
    expect(clientSrc).toContain("inventoryCountHref");
    expect(clientSrc).toContain("row.id");
  });

  it("Artikelliste öffnet den Datensatz aus der id-Query", () => {
    expect(articlesSrc).toContain('searchParams.get("id")');
    expect(articlesSrc).toContain("setViewArticle");
  });

  it("Bestand übernimmt warehouse aus der URL", () => {
    expect(stockSrc).toContain('searchParams.get("warehouse")');
  });

  it("Inventur übernimmt id aus der URL", () => {
    expect(countsSrc).toContain('searchParams.get("id")');
  });
});
