import { describe, expect, it } from "vitest";
import {
  inventoryArticleHref,
  inventoryCountHref,
  inventoryStockWarehouseHref,
} from "../inventory-entity-href";

describe("inventory entity hrefs", () => {
  it("öffnet den Artikel im Lager-Hub, nicht nur die Bestandsliste", () => {
    expect(inventoryArticleHref("art-9")).toBe("/dashboard/inventory?tab=articles&id=art-9");
  });

  it("öffnet den Bestand eines Lagers", () => {
    expect(inventoryStockWarehouseHref("wh-2")).toBe(
      "/dashboard/inventory?tab=stock&warehouse=wh-2",
    );
  });

  it("öffnet die konkrete Inventur", () => {
    expect(inventoryCountHref("count-3")).toBe("/dashboard/inventory?tab=counts&id=count-3");
  });
});
