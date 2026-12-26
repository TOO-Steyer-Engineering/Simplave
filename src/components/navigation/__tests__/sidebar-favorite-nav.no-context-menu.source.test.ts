/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const srcPath = join(process.cwd(), "src/components/navigation/sidebar-favorite-nav.tsx");

describe("sidebar FavoriteNavWrap", () => {
  it("hat kein Rechtsklick-Context-Menü mehr", () => {
    const src = readFileSync(srcPath, "utf8");
    expect(src).not.toContain("AppContextMenuSurface");
    expect(src).not.toContain("AppContextMenuAction");
    expect(src).toContain("FavoriteRowActions");
    expect(src).not.toMatch(/useIsMobile/);
  });
});
