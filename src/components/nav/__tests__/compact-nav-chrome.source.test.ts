import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("compact nav chrome cleanup", () => {
  it("CompactPagesHost rendert nie mehr die Canvas-Seitenleiste", () => {
    const src = readFileSync(
      new URL("../CompactPagesMenu.tsx", import.meta.url),
      "utf8",
    );
    expect(src).toMatch(/export function CompactPagesHost\(\)[\s\S]*?return null/);
    expect(src).not.toMatch(
      /export function CompactPagesHost\(\)[\s\S]*?return <CompactPagesMenu/,
    );
  });

  it("StickySectionAnchorNav hängt keine CompactPages-Leiste mehr an", () => {
    const src = readFileSync(
      new URL("../../ui/sticky-section-anchor-nav.tsx", import.meta.url),
      "utf8",
    );
    expect(src).toContain("function CompactStickyLeading");
    expect(src).toMatch(/function CompactStickyLeading[\s\S]*?return null/);
    expect(src).not.toMatch(/return <CompactPagesMenu group=\{group\} embedded \/>/);
  });

  it("SidebarNav blendet Favoriten-Sektion in compact aus; Sterne sind überall aus", () => {
    const navSrc = readFileSync(
      new URL("../../../app/(main)/SidebarNav.tsx", import.meta.url),
      "utf8",
    );
    const favSrc = readFileSync(
      new URL("../../navigation/sidebar-favorite-nav.tsx", import.meta.url),
      "utf8",
    );
    expect(navSrc).toMatch(
      /if \(section\.id === FAVORITES_SECTION_ID\) \{[\s\S]*?if \(compact\) return null/,
    );
    expect(favSrc).toContain("Favoriten-Sterne in der Sidebar vorerst überall aus");
    expect(favSrc).toMatch(/export function FavoriteRowActions[\s\S]*?\n  return null;\n}/);
  });

  it("Dashboard in compact mit Label; nur bei Sidebar-Collapse ohne Text", () => {
    const src = readFileSync(
      new URL("../../../app/(main)/SidebarNav.tsx", import.meta.url),
      "utf8",
    );
    const singleBlock = src.slice(src.indexOf("if (singleItem)"));
    expect(singleBlock).toContain("hideDashboardLabel");
    expect(singleBlock).toContain("compact && isCollapsed");
    expect(singleBlock).toContain("sidebarCompactLabelClass");
  });
});
