import { describe, expect, it } from "vitest";
import {
  SIDEBAR_HEADER_CHROME_NARROW_CREATE_LABEL_CLASS,
  SIDEBAR_HEADER_CHROME_NARROW_CREATE_ROW_CLASS,
  SIDEBAR_HEADER_CHROME_NARROW_CREATE_TRIGGER_CLASS,
  SIDEBAR_HEADER_CHROME_NARROW_SEARCH_WRAP_CLASS,
  SIDEBAR_WIDTH_COMPACT,
  sidebarCompactItemClass,
  sidebarCompactItemContentClass,
  sidebarCompactLabelClass,
  sidebarCompactSubmenuIndentClass,
} from "@/lib/nav/sidebar-compact-layout";

describe("sidebar-compact-layout", () => {
  it("nutzt feste schmale Rail-Breite (eine Spalte)", () => {
    expect(SIDEBAR_WIDTH_COMPACT).toBe("5.75rem");
  });

  it("stapelt Icon über Label in voller Spaltenbreite", () => {
    const top = sidebarCompactItemContentClass("top");
    expect(top).toContain("flex-col");
    expect(top).toContain("items-center");
    expect(top).toContain("w-full");
    expect(sidebarCompactItemClass()).toContain("w-full");
    expect(sidebarCompactLabelClass("top")).toContain("text-[10px]");
    expect(sidebarCompactLabelClass("top")).toContain("whitespace-nowrap");
    expect(sidebarCompactLabelClass("sub")).toContain("text-[9px]");
  });

  it("vermeidet Linkseinrückung in Kompakt (kein Versatz)", () => {
    expect(sidebarCompactSubmenuIndentClass()).toContain("pl-0");
    expect(sidebarCompactSubmenuIndentClass()).not.toContain("pl-1.5");
  });

  it("stellt Header-Chrome in Kompakt-Dichte auf schmale Icon-Variante", () => {
    expect(SIDEBAR_HEADER_CHROME_NARROW_SEARCH_WRAP_CLASS).toContain(
      "group-data-[nav-density=compact]/sidebar-wrapper",
    );
    expect(SIDEBAR_HEADER_CHROME_NARROW_CREATE_ROW_CLASS).toContain(
      "group-data-[nav-density=compact]/sidebar-wrapper",
    );
    expect(SIDEBAR_HEADER_CHROME_NARROW_CREATE_LABEL_CLASS).toContain(
      "group-data-[nav-density=compact]/sidebar-wrapper:hidden",
    );
    expect(SIDEBAR_HEADER_CHROME_NARROW_CREATE_TRIGGER_CLASS).toContain(
      "group-data-[nav-density=compact]/sidebar-wrapper:w-8",
    );
  });
});
