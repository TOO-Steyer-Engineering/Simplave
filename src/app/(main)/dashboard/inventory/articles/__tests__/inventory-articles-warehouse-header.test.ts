import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const clientSrc = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/inventory/articles/InventoryArticlesClient.tsx"),
  "utf8",
);

describe("InventoryArticlesClient header", () => {
  it("legt Anlegen nicht mehr als eigene Header-Buttons, sondern über Erstellen", () => {
    expect(clientSrc).not.toContain("BrowseHeaderPrimaryButton");
    expect(clientSrc).not.toMatch(/label=\{t\("inventory\.createWarehouse"\)\}/);
    expect(clientSrc).not.toMatch(/label=\{t\("inventory\.createArticle"\)\}/);
  });
});
