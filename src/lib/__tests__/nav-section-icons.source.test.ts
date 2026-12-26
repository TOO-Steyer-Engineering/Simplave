import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("../nav-section-icons.tsx", import.meta.url), "utf8");

describe("nav-section-icons", () => {
  it("nutzt die freien Icon-Komponenten statt eigener SVG-Pfade", () => {
    expect(source).toContain('@/components/icons/duotone');
    expect(source).toContain("Building07");
    expect(source).toContain("LayoutGrid01");
    expect(source).toContain("SUBMENU_ICON_CLASS");
    expect(source).not.toContain("strokeWidth={2}");
    expect(source).not.toContain('fill="none" stroke="currentColor"');
  });
});
