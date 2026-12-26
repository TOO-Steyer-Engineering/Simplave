import { describe, expect, it } from "vitest";
import {
  catalogContainsLabel,
  mergeCatalogLabels,
  normalizeCatalogLabel,
  shouldRememberCatalogLabel,
} from "../finance-line-catalog";

describe("finance-line-catalog", () => {
  it("normalizes label whitespace", () => {
    expect(normalizeCatalogLabel("  Stk  ")).toBe("Stk");
    expect(normalizeCatalogLabel("Std.\t")).toBe("Std.");
    expect(normalizeCatalogLabel("   ")).toBe("");
  });

  it("always remembers units and only remembers descriptions when flagged", () => {
    expect(shouldRememberCatalogLabel("unit", "kg", false)).toBe(true);
    expect(shouldRememberCatalogLabel("unit", "  ", true)).toBe(false);
    expect(shouldRememberCatalogLabel("description", "Montage", false)).toBe(false);
    expect(shouldRememberCatalogLabel("description", "Montage", true)).toBe(true);
    expect(shouldRememberCatalogLabel("subject", "Hydraulikpresse", false)).toBe(false);
    expect(shouldRememberCatalogLabel("subject", "Hydraulikpresse", true)).toBe(true);
  });

  it("merges the current value into catalog options without duplicates", () => {
    expect(mergeCatalogLabels(["Stk", "kg"], "STK")).toEqual(["kg", "Stk"]);
    expect(mergeCatalogLabels(["Stk"], "Std")).toEqual(["Std", "Stk"]);
  });

  it("detects whether a label is already stored", () => {
    expect(catalogContainsLabel(["Stk", "kg"], "stk")).toBe(true);
    expect(catalogContainsLabel(["Stk"], "Std")).toBe(false);
  });
});
